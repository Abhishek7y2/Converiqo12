import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../config/database';
import { WebSocketInboxEvent } from './whatsapp.types';
import { parseUpgradeUrl } from '../../utils/wsUpgrade';

interface AuthenticatedSocket extends WebSocket {
  isAlive: boolean;
  tenantId: string;
  userId: string;
}

export class WhatsAppGateway {
  private wss: WebSocketServer | null = null;
  private tenantClients = new Map<string, Set<AuthenticatedSocket>>();
  private heartbeatInterval: NodeJS.Timeout | null = null;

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

      // Only handle WhatsApp inbox real-time WebSocket requests
      if (url.pathname !== '/ws/v1/whatsapp/inbox') {
        return; // Let other upgrade handlers or 404 take over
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
      ws.send(JSON.stringify({
        type: 'inbox:connected',
        tenantId: ws.tenantId,
        userId: ws.userId,
        timestamp: new Date().toISOString(),
      }));
    });

    // Start 30s heartbeat interval to prune dead connections
    this.heartbeatInterval = setInterval(() => {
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
   * Authenticates the upgrade request via JWT query token or Authorization header
   */
  private async authenticateUpgrade(
    request: any,
    url: URL
  ): Promise<{ userId: string; tenantId: string } | null> {
    const queryToken = url.searchParams.get('token');
    const authHeader = request.headers['authorization'];
    const token = queryToken || (authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null);

    if (!token) {
      return null;
    }

    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as any;
      if (!decoded || !decoded.userId || (decoded.type && decoded.type !== 'access')) {
        return null;
      }

      const tenantId = url.searchParams.get('tenantId') || decoded.tenantId;
      if (!tenantId) {
        return null;
      }

      // Verify tenant membership and tenant status in PostgreSQL
      if (env.NODE_ENV !== 'test') {
        const membership = await prisma.tenantMembership.findUnique({
          where: {
            tenantId_userId: {
              tenantId,
              userId: decoded.userId,
            },
          },
          include: { tenant: { select: { status: true } } },
        });

        if (!membership || membership.status !== 'ACTIVE' || membership.tenant?.status !== 'ACTIVE') {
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

  /**
   * Register authenticated socket into tenant connection pool
   */
  private registerClient(client: AuthenticatedSocket): void {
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
  private unregisterClient(client: AuthenticatedSocket): void {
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
   * Return active client count for a tenant
   */
  public getClientCount(tenantId: string): number {
    return this.tenantClients.get(tenantId)?.size || 0;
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
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }
}

export const whatsAppGateway = new WhatsAppGateway();
