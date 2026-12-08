import { prisma } from '../../../config/database';
import { countTokens } from '../chunking/tokenizer';
import { memoryVectorCache } from '../vector-store/memory-vector-cache';
import {
  FusedCandidate,
  AssembledParentContext,
  AssembledContextSection,
  AssembledParentChunkContext,
} from './retrieval.types';

export interface ContextAssemblyOptions {
  maxContextTokens?: number; // Configurable budget, default: 2000
  expandSiblings?: boolean; // Expand to adjacent chunks (chunkIndex - 1, + 1)
}

/**
 * Counts tokens using js-tiktoken (cl100k_base) with heuristic fallback for very large inputs.
 */
export function estimateTokens(text: string): number {
  return countTokens(text);
}

export class ContextAssemblyService {
  /**
   * Source-aware parent-context assembler.
   *
   * 1. Preserves source document, page, heading, and chunk provenance.
   * 2. Expands selected child chunks to parent section/adjacent context within tenant isolation boundaries.
   * 3. Deduplicates shared parent contexts across multiple retrieved child chunks.
   * 4. Enforces a strict configurable token budget (heuristic-based).
   * 5. Keeps returned child matches and assembled parent context clearly distinguishable.
   */
  public async assembleContext(
    tenantId: string,
    candidates: FusedCandidate[],
    options: ContextAssemblyOptions = {}
  ): Promise<{
    candidatesWithParent: FusedCandidate[];
    assembledContext: AssembledParentContext;
  }> {
    const maxBudget = options.maxContextTokens ?? 2000;
    const expandSiblings = options.expandSiblings ?? true;

    if (candidates.length === 0) {
      return {
        candidatesWithParent: [],
        assembledContext: {
          sections: [],
          totalEstimatedTokens: 0,
          tokenBudget: maxBudget,
          budgetExceeded: false,
          tokenEstimationMethod: 'heuristic-char-div-4',
        },
      };
    }

    // Step 1: Collect document and chunk boundaries to fetch sibling/parent context
    const docIds = Array.from(new Set(candidates.map((c) => c.documentId)));

    // Fetch tenant-scoped chunks for these documents to assemble parent context
    let allDocChunks: Array<{
      id: string;
      documentId: string;
      chunkIndex: number;
      content: string;
      heading: string | null;
      metadata: any;
    }> = [];

    const memorySiblings = memoryVectorCache.getSiblingChunksFromMemory(tenantId, docIds);
    if (memorySiblings) {
      allDocChunks = memorySiblings;
    } else {
      const neededIndices = Array.from(
        new Set(
          candidates.flatMap((c) =>
            expandSiblings
              ? [Math.max(0, c.chunkIndex - 1), c.chunkIndex, c.chunkIndex + 1]
              : [c.chunkIndex]
          )
        )
      );
      try {
        allDocChunks = await prisma.knowledgeChunk.findMany({
          where: {
            tenantId,
            documentId: { in: docIds },
            chunkIndex: { in: neededIndices },
          },
          select: {
            id: true,
            documentId: true,
            chunkIndex: true,
            content: true,
            heading: true,
            metadata: true,
          },
          orderBy: [{ documentId: 'asc' }, { chunkIndex: 'asc' }],
        });
      } catch {
        // In mockDb or disconnected environment, synthesize parent context from candidates
        allDocChunks = candidates.map((c) => ({
          id: c.chunkId,
          documentId: c.documentId,
          chunkIndex: c.chunkIndex,
          content: c.content,
          heading: c.heading,
          metadata: c.metadata,
        }));
      }
    }

    // Build lookup map by documentId -> chunkIndex -> chunk
    const chunkMap = new Map<string, Map<number, (typeof allDocChunks)[0]>>();
    for (const chunk of allDocChunks) {
      if (!chunkMap.has(chunk.documentId)) {
        chunkMap.set(chunk.documentId, new Map());
      }
      chunkMap.get(chunk.documentId)!.set(chunk.chunkIndex, chunk);
    }

    // Step 2: Decorate each candidate with its individual parent/adjacent context
    const candidatesWithParent: FusedCandidate[] = candidates.map((candidate) => {
      const docChunks = chunkMap.get(candidate.documentId);
      const adjacentIndices: number[] = [candidate.chunkIndex];
      const contentParts: string[] = [];

      if (expandSiblings && docChunks) {
        const prev = docChunks.get(candidate.chunkIndex - 1);
        if (prev && (!prev.heading || prev.heading === candidate.heading)) {
          adjacentIndices.unshift(candidate.chunkIndex - 1);
          contentParts.push(prev.content);
        }

        contentParts.push(candidate.content);

        const next = docChunks.get(candidate.chunkIndex + 1);
        if (next && (!next.heading || next.heading === candidate.heading)) {
          adjacentIndices.push(candidate.chunkIndex + 1);
          contentParts.push(next.content);
        }
      } else {
        contentParts.push(candidate.content);
      }

      // Deduplicate overlapping lines within content parts
      const parentContent = Array.from(new Set(contentParts)).join('\n\n');

      const parentContext: AssembledParentChunkContext = {
        parentHeading: candidate.heading,
        parentContent,
        estimatedTokens: estimateTokens(parentContent),
        adjacentChunkIndices: adjacentIndices,
      };

      return {
        ...candidate,
        parentContext,
      };
    });

    // Step 3: Assemble aggregate parent context across unique sections (deduplicated)
    // Group candidates by section key: `${documentId}::${heading || 'General'}`
    const sectionMap = new Map<
      string,
      {
        documentId: string;
        fileName: string;
        heading: string | null;
        chunks: Set<string>;
        chunkIndices: Set<number>;
      }
    >();

    for (const c of candidates) {
      const key = `${c.documentId}::${c.heading || '__NO_HEADING__'}`;
      if (!sectionMap.has(key)) {
        sectionMap.set(key, {
          documentId: c.documentId,
          fileName: c.fileName,
          heading: c.heading,
          chunks: new Set(),
          chunkIndices: new Set(),
        });
      }
      const section = sectionMap.get(key)!;
      section.chunks.add(c.content);
      section.chunkIndices.add(c.chunkIndex);

      // Also include adjacent sibling chunks for this section if available
      const docChunks = chunkMap.get(c.documentId);
      if (docChunks && expandSiblings) {
        const prev = docChunks.get(c.chunkIndex - 1);
        if (prev && prev.heading === c.heading) {
          section.chunks.add(prev.content);
          section.chunkIndices.add(c.chunkIndex - 1);
        }
        const next = docChunks.get(c.chunkIndex + 1);
        if (next && next.heading === c.heading) {
          section.chunks.add(next.content);
          section.chunkIndices.add(c.chunkIndex + 1);
        }
      }
    }

    // Step 4: Budget enforcement
    const sections: AssembledContextSection[] = [];
    let currentTokens = 0;
    let budgetExceeded = false;

    for (const [_, sec] of sectionMap) {
      // Sort chunk indices to preserve natural reading order
      const sortedIndices = Array.from(sec.chunkIndices).sort((a, b) => a - b);
      const docChunks = chunkMap.get(sec.documentId);

      const sectionTexts: string[] = [];
      if (docChunks) {
        for (const idx of sortedIndices) {
          const chunk = docChunks.get(idx);
          if (chunk) sectionTexts.push(chunk.content);
        }
      } else {
        sectionTexts.push(...Array.from(sec.chunks));
      }

      const mergedContent = Array.from(new Set(sectionTexts)).join('\n\n');
      const sectionEstimatedTokens = estimateTokens(mergedContent);

      if (currentTokens + sectionEstimatedTokens <= maxBudget) {
        sections.push({
          documentId: sec.documentId,
          fileName: sec.fileName,
          heading: sec.heading,
          content: mergedContent,
          estimatedTokens: sectionEstimatedTokens,
          sourceChunkIndices: sortedIndices,
        });
        currentTokens += sectionEstimatedTokens;
      } else {
        // Budget reached: either partially fit or stop adding sections
        budgetExceeded = true;
        const remainingBudget = maxBudget - currentTokens;
        if (remainingBudget >= 50) {
          // Truncate to remaining budget characters (budget * 4)
          const charLimit = remainingBudget * 4;
          const truncatedContent = `${mergedContent.slice(0, charLimit)}... [TRUNCATED DUE TO TOKEN BUDGET]`;
          const truncatedTokens = estimateTokens(truncatedContent);
          sections.push({
            documentId: sec.documentId,
            fileName: sec.fileName,
            heading: sec.heading,
            content: truncatedContent,
            estimatedTokens: truncatedTokens,
            sourceChunkIndices: sortedIndices,
          });
          currentTokens += truncatedTokens;
        }
        break;
      }
    }

    return {
      candidatesWithParent,
      assembledContext: {
        sections,
        totalEstimatedTokens: currentTokens,
        tokenBudget: maxBudget,
        budgetExceeded,
        tokenEstimationMethod: 'heuristic-char-div-4',
      },
    };
  }
}

export const contextAssemblyService = new ContextAssemblyService();
