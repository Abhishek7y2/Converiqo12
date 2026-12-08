import { AppError, ValidationError } from '../../utils/errors';

export interface ValidatedNode {
  id: string;
  nodeType: string;
  config: Record<string, any>;
  positionX?: number;
  positionY?: number;
}

export interface ValidatedConnection {
  id?: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceHandle?: string | null;
  fromAnchor?: string | null;
  toAnchor?: string | null;
}

export interface DAGValidationResult {
  isValid: boolean;
  triggerNodeId: string;
  topologicalOrder: string[];
  nodeCount: number;
  edgeCount: number;
}

export class DAGValidatorService {
  /**
   * Validates that the workflow graph is a well-formed Directed Acyclic Graph (DAG)
   * with a single root trigger, full reachability, proper condition branching,
   * and no circular dependencies.
   *
   * Rejections:
   * - Cycles -> HTTP 400 with code "CYCLE_DETECTED"
   * - Missing / multiple triggers -> ValidationError (HTTP 400)
   * - Disconnected / unreachable nodes -> ValidationError (HTTP 400)
   * - Condition branch errors -> ValidationError (HTTP 400)
   */
  public validateDAG(
    nodes: ValidatedNode[],
    connections: ValidatedConnection[]
  ): DAGValidationResult {
    // 1. Graph cannot be empty
    if (!nodes || nodes.length === 0) {
      throw new ValidationError(
        'Workflow graph cannot be empty. At least one trigger node is required.',
        null,
        'EMPTY_GRAPH'
      );
    }

    // 2. Validate node uniqueness
    const nodeMap = new Map<string, ValidatedNode>();
    for (const node of nodes) {
      if (!node.id || typeof node.id !== 'string') {
        throw new ValidationError('Every node must have a valid string ID.', null, 'INVALID_NODE_ID');
      }
      if (nodeMap.has(node.id)) {
        throw new ValidationError(
          `Duplicate node ID "${node.id}" detected in workflow graph.`,
          { nodeId: node.id },
          'DUPLICATE_NODE_ID'
        );
      }
      nodeMap.set(node.id, node);
    }

    // 3. Unique Root Trigger Check
    const triggerNodes = nodes.filter(
      (n) => n.nodeType.toUpperCase() === 'TRIGGER'
    );
    if (triggerNodes.length === 0) {
      throw new ValidationError(
        'Workflow graph must contain exactly one root TRIGGER node.',
        null,
        'NO_TRIGGER_NODE'
      );
    }
    if (triggerNodes.length > 1) {
      throw new ValidationError(
        `Workflow graph contains ${triggerNodes.length} TRIGGER nodes. Exactly one root TRIGGER node is permitted.`,
        { triggerNodeIds: triggerNodes.map((t) => t.id) },
        'MULTIPLE_TRIGGER_NODES'
      );
    }

    const triggerNode = triggerNodes[0];

    // 4. Validate connections endpoints and self-loops
    const edgeSet = new Set<string>();
    const outgoingMap = new Map<string, ValidatedConnection[]>();
    const inDegreeMap = new Map<string, number>();

    for (const node of nodes) {
      outgoingMap.set(node.id, []);
      inDegreeMap.set(node.id, 0);
    }

    for (let i = 0; i < connections.length; i++) {
      const conn = connections[i];
      const { sourceNodeId, targetNodeId, sourceHandle } = conn;

      if (!sourceNodeId || !nodeMap.has(sourceNodeId)) {
        throw new ValidationError(
          `Connection at index ${i} specifies missing or invalid sourceNodeId: "${sourceNodeId}".`,
          { connectionIndex: i, sourceNodeId },
          'INVALID_EDGE_ENDPOINT'
        );
      }

      if (!targetNodeId || !nodeMap.has(targetNodeId)) {
        throw new ValidationError(
          `Connection at index ${i} specifies missing or invalid targetNodeId: "${targetNodeId}".`,
          { connectionIndex: i, targetNodeId },
          'INVALID_EDGE_ENDPOINT'
        );
      }

      // Check self-loop -> Instant cycle
      if (sourceNodeId === targetNodeId) {
        throw new AppError(
          `Cycle detected in workflow graph: node "${sourceNodeId}" connects directly to itself.`,
          400,
          'CYCLE_DETECTED',
          { sourceNodeId, targetNodeId }
        );
      }

      // Check duplicate edge
      const edgeKey = `${sourceNodeId}->${targetNodeId}#${sourceHandle || 'default'}`;
      if (edgeSet.has(edgeKey)) {
        throw new ValidationError(
          `Duplicate connection from node "${sourceNodeId}" to "${targetNodeId}" with handle "${sourceHandle || 'default'}".`,
          { sourceNodeId, targetNodeId, sourceHandle },
          'DUPLICATE_EDGE'
        );
      }
      edgeSet.add(edgeKey);

      outgoingMap.get(sourceNodeId)!.push(conn);
      inDegreeMap.set(targetNodeId, (inDegreeMap.get(targetNodeId) || 0) + 1);
    }

    // 5. Root Trigger cannot have incoming connections
    if ((inDegreeMap.get(triggerNode.id) || 0) > 0) {
      // Incoming connection to trigger forms a cycle or violates unique root
      throw new AppError(
        `Cycle detected or invalid root: TRIGGER node "${triggerNode.id}" has incoming connections. The root trigger must have in-degree 0.`,
        400,
        'CYCLE_DETECTED',
        { triggerNodeId: triggerNode.id, inDegree: inDegreeMap.get(triggerNode.id) }
      );
    }

    // 6. Condition Node Outbound Branches Validation
    const conditionNodes = nodes.filter((n) => n.nodeType.toUpperCase() === 'CONDITION');
    for (const condNode of conditionNodes) {
      const outConns = outgoingMap.get(condNode.id) || [];
      const hasTrueBranch = outConns.some(
        (c) => c.sourceHandle?.toLowerCase() === 'true'
      );
      const hasFalseBranch = outConns.some(
        (c) => c.sourceHandle?.toLowerCase() === 'false'
      );

      if (!hasTrueBranch || !hasFalseBranch) {
        throw new ValidationError(
          `CONDITION node "${condNode.id}" must have both "true" and "false" outbound branch connections. (Found: true=${hasTrueBranch}, false=${hasFalseBranch})`,
          {
            nodeId: condNode.id,
            hasTrueBranch,
            hasFalseBranch,
          },
          'CONDITION_BRANCH_MISSING'
        );
      }
    }

    // 7. Reachability Check: Traverse from unique root trigger via BFS
    const reachable = new Set<string>();
    const bfsQueue: string[] = [triggerNode.id];
    reachable.add(triggerNode.id);

    while (bfsQueue.length > 0) {
      const current = bfsQueue.shift()!;
      const neighbors = outgoingMap.get(current) || [];
      for (const edge of neighbors) {
        if (!reachable.has(edge.targetNodeId)) {
          reachable.add(edge.targetNodeId);
          bfsQueue.push(edge.targetNodeId);
        }
      }
    }

    for (const node of nodes) {
      if (!reachable.has(node.id)) {
        throw new ValidationError(
          `Node "${node.id}" (${node.nodeType}) is unreachable from the root trigger node. All workflow nodes must be connected.`,
          { unreachableNodeId: node.id, nodeType: node.nodeType },
          'UNREACHABLE_NODE'
        );
      }
    }

    // 8. Cycle Detection & Topological Sort (Kahn's Algorithm)
    // Create a copy of inDegreeMap
    const inDegreeCopy = new Map<string, number>(inDegreeMap);
    const kahnQueue: string[] = [];

    // All nodes with in-degree 0
    for (const [nodeId, deg] of inDegreeCopy.entries()) {
      if (deg === 0) {
        kahnQueue.push(nodeId);
      }
    }

    const topologicalOrder: string[] = [];

    while (kahnQueue.length > 0) {
      const u = kahnQueue.shift()!;
      topologicalOrder.push(u);

      const outEdges = outgoingMap.get(u) || [];
      for (const edge of outEdges) {
        const v = edge.targetNodeId;
        const currentDeg = inDegreeCopy.get(v)! - 1;
        inDegreeCopy.set(v, currentDeg);
        if (currentDeg === 0) {
          kahnQueue.push(v);
        }
      }
    }

    if (topologicalOrder.length < nodes.length) {
      // Cycle exists in the graph
      throw new AppError(
        'Cycle detected in workflow graph: graph must be a directed acyclic graph (DAG).',
        400,
        'CYCLE_DETECTED',
        {
          processedNodes: topologicalOrder.length,
          totalNodes: nodes.length,
        }
      );
    }

    return {
      isValid: true,
      triggerNodeId: triggerNode.id,
      topologicalOrder,
      nodeCount: nodes.length,
      edgeCount: connections.length,
    };
  }
}

export const dagValidatorService = new DAGValidatorService();
