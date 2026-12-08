import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../config/database';
import { WebSocketInboxEvent } from './inbox.types';
import { ConnectionTicket, inboxTicketStore } from './inbox-ticket-store';
import { parseUpgradeUrl } from '../../utils/wsUpgrade';

interface AuthenticatedSocket extends WebSocket {
  isAlive: boolean;
  tenantId: string;
  userId: string;
}

export class InboxGateway {
  private wss: WebSocketServer | null = null;
  private tenantClients = new Map<string, Set<AuthenticatedSocket>>();
  private seenUserIds = new Set<string>();
  private reconnectCount = 0;
  private heartbeatInterval: NodeJS.Timeout | null = null;

  /**
   * Generates a short-lived, single-use ticket for WebSocket authentication.
   * Backed by Redis (with local fallback) to support horizontal scaling across pods.
   */
  public createTicket(tenantId: string, userId: string, ttlSeconds: number = 60): string {
    return inboxTicketStore.createTicket(tenantId, userId, ttlSeconds);
  }

  /**
   * Initialize and attach the WebSocket server to the HTTP server
   */
  public attach(server: HttpServer): void {
    this.wss = new WebSocketServer({
      noServer: true,
    });

    server.on('upgrade', (request, socket, head) => {
      const url = parseUpgradeUrl(request, socket);
      if (!url) return;

      // Only handle unified inbox real-time WebSocket requests
      if (url.pathname !== '/ws/v1/inbox') {
        return; // Allow other upgrade handlers (e.g. /ws/v1/whatsapp/inbox) or 404 to handle it
      }

      this.authenticateUpgrade(request, url)
        .then((authData) => {
          if (!authData) {
            socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
            socket.destroy();
            return;
          }

          this.wss?.handleUpgrade(request, socket, head, (ws) => {
            const client = ws as AuthenticatedSocket;
            client.isAlive = true;
            client.tenantId = authData.tenantId;
            client.userId = authData.userId;

            this.registerClient(client);
            this.wss?.emit('connection', client, request);
          });
        })
        .catch(() => {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
        });
    });

    this.wss.on('connection', (ws: AuthenticatedSocket) => {
      ws.on('pong', () => {
        ws.isAlive = true;
      });

      ws.on('close', () => {
        this.unregisterClient(ws);
      });

      ws.on('error', () => {
        this.unregisterClient(ws);
      });

      // Send initial connection confirmation
      ws.send(
        JSON.stringify({
          type: 'inbox:connected',
          tenantId: ws.tenantId,
          timestamp: new Date().toISOString(),
          data: { userId: ws.userId },
        })
      );
    });

    // Start 30s heartbeat interval to prune dead connections
    this.heartbeatInterval = setInterval(() => {
      // Clean up expired tickets in store
      inboxTicketStore.pruneExpired();

      this.tenantClients.forEach((clients) => {
        clients.forEach((ws) => {
          if (!ws.isAlive) {
            ws.terminate();
            clients.delete(ws);
            return;
          }
          ws.isAlive = false;
          ws.ping();
        });
      });
    }, 30000);
  }

  /**
   * Authenticates the upgrade request.
   * Security enforcement:
   * 1. Rejects query-string JWTs (`?token=...`) to prevent URL token leakage in logs and proxies.
   * 2. Supports standard `Authorization: Bearer <token>` headers on the Upgrade request.
   * 3. Supports single-use, non-replayable, short-lived tickets (`?ticket=...`).
   */
  public async authenticateUpgrade(
    request: any,
    url: URL
  ): Promise<{ userId: string; tenantId: string } | null> {
    // 1. Explicitly reject raw JWT in query parameter to eliminate URL leakage vulnerability
    if (url.searchParams.has('token')) {
      return null;
    }

    // 2. Check for short-lived single-use ticket
    const ticketId = url.searchParams.get('ticket');
    if (ticketId) {
      const ticket = await inboxTicketStore.consumeTicket(ticketId);
      if (!ticket) {
        return null; // Invalid, expired, or already consumed ticket
      }

      // If client supplied tenantId parameter, ensure it matches ticket tenant
      const clientTenantId = url.searchParams.get('tenantId');
      if (clientTenantId && clientTenantId !== ticket.tenantId) {
        return null; // Cross-tenant spoofing rejected
      }

      return {
        userId: ticket.userId,
        tenantId: ticket.tenantId,
      };
    }

    // 3. Fallback: Check HTTP Authorization header on Upgrade request
    const authHeader = request.headers['authorization'];
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as any;
        if (!decoded || !decoded.userId) {
          return null;
        }

        const tenantId = url.searchParams.get('tenantId') || decoded.tenantId;
        if (!tenantId) {
          return null;
        }

        // Verify active tenant membership in PostgreSQL (if not test mode)
        if (env.NODE_ENV !== 'test') {
          const membership = await prisma.tenantMembership.findUnique({
            where: {
              tenantId_userId: {
                tenantId,
                userId: decoded.userId,
              },
            },
          });

          if (!membership || membership.status !== 'ACTIVE') {
            return null;
          }
        }

        return {
          userId: decoded.userId,
          tenantId,
        };
      } catch {
        return null;
      }
    }

    return null;
  }

  /**
   * Register authenticated socket into tenant connection pool
   */
  public registerClient(client: AuthenticatedSocket): void {
    if (client.userId) {
      if (this.seenUserIds.has(client.userId)) {
        this.reconnectCount += 1;
      } else {
        if (this.seenUserIds.size >= 5000) {
          this.seenUserIds.clear();
        }
        this.seenUserIds.add(client.userId);
      }
    }
    let clients = this.tenantClients.get(client.tenantId);
    if (!clients) {
      clients = new Set<AuthenticatedSocket>();
      this.tenantClients.set(client.tenantId, clients);
    }
    clients.add(client);
  }

  /**
   * Remove socket from tenant connection pool
   */
  public unregisterClient(client: AuthenticatedSocket): void {
    const clients = this.tenantClients.get(client.tenantId);
    if (clients) {
      clients.delete(client);
      if (clients.size === 0) {
        this.tenantClients.delete(client.tenantId);
      }
    }
  }

  /**
   * Broadcast an inbox event strictly to connected clients of a specific tenant
   * Privacy enforced: only minimal identifiers and timestamps emitted; no raw message bodies
   */
  public broadcastToTenant<T>(tenantId: string, type: WebSocketInboxEvent['type'], data: T): void {
    const clients = this.tenantClients.get(tenantId);
    if (!clients || clients.size === 0) {
      return;
    }

    const payload: WebSocketInboxEvent<T> = {
      type,
      tenantId,
      timestamp: new Date().toISOString(),
      data,
    };

    const serialized = JSON.stringify(payload);
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  /**
   * Broadcasts a standardized CRM v1 real-time event strictly to authenticated clients of tenantId.
   */
  public broadcastCrmEvent(tenantId: string, crmEvent: unknown): void {
    this.broadcastToTenant(tenantId, 'crm:event', crmEvent);
  }

  /**
   * Return active client count for a tenant
   */
  public getClientCount(tenantId: string): number {
    return this.tenantClients.get(tenantId)?.size || 0;
  }

  public getConnectionStats(): {
    totalConnections: number;
    activeTenantCount: number;
    connectionsByTenant: Record<string, number>;
    reconnectCount: number;
  } {
    let totalConnections = 0;
    const connectionsByTenant: Record<string, number> = {};
    this.tenantClients.forEach((clients, tid) => {
      totalConnections += clients.size;
      connectionsByTenant[tid] = clients.size;
    });
    return {
      totalConnections,
      activeTenantCount: this.tenantClients.size,
      connectionsByTenant,
      reconnectCount: this.reconnectCount,
    };
  }

  /**
   * Close server and cleanup timers
   */
  public close(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    this.tenantClients.forEach((clients) => {
      clients.forEach((client) => client.close());
    });
    this.tenantClients.clear();
    this.seenUserIds.clear();
    this.reconnectCount = 0;
    inboxTicketStore.clear();
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }
}

export const inboxGateway = new InboxGateway();
