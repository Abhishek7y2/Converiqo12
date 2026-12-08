import { inboxService } from './inboxService';

export type CrmConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export type CrmEventName =
  | 'crm.lead.created'
  | 'crm.lead.updated'
  | 'crm.contact.updated'
  | 'crm.deal.updated'
  | 'crm.task.created'
  | 'crm.task.updated'
  | 'crm.followup.scheduled'
  | 'crm.followup.updated'
  | 'crm.appointment.scheduled'
  | 'crm.order.created'
  | 'crm.order.updated'
  | 'crm.invoice.created'
  | 'crm.reminder.sent'
  | 'crm.reminder.failed'
  | 'crm.inbox.activity_created';

export interface CrmRealtimePayload {
  eventId: string;
  event: CrmEventName | string;
  version: number;
  sequence?: number;
  tenantId: string;
  entityId: string;
  entityType: string;
  timestamp: string;
  data: Record<string, unknown>;
}

export type CrmEventHandler = (payload: CrmRealtimePayload) => void;
export type StatusListener = (status: CrmConnectionStatus, lastSyncedAt: string | null) => void;

const MAX_SEEN_EVENT_IDS = 500;
const BASE_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 30_000;

export function isValidCrmEventPayload(raw: unknown): raw is CrmRealtimePayload {
  if (!raw || typeof raw !== 'object') return false;
  const p = raw as Record<string, unknown>;
  return (
    typeof p.eventId === 'string' &&
    p.eventId.length > 0 &&
    typeof p.event === 'string' &&
    p.event.length > 0 &&
    p.version === 1 &&
    typeof p.entityId === 'string' &&
    p.entityId.length > 0 &&
    typeof p.entityType === 'string' &&
    p.entityType.length > 0 &&
    typeof p.data === 'object' &&
    p.data !== null
  );
}

export class CrmRealtimeClient {
  private ws: WebSocket | null = null;
  private status: CrmConnectionStatus = 'disconnected';
  private lastSyncedAt: string | null = null;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private intentionallyClosed = false;
  private activeTenantKey: string | null = null;
  private lastSequence: number | null = null;
  private missedEventsDetected = 0;

  private readonly seenEventIds = new Set<string>();
  private readonly eventListeners = new Map<string, Set<CrmEventHandler>>();
  private readonly statusListeners = new Set<StatusListener>();
  private readonly reconcileListeners = new Set<(reason: string) => void>();

  public getMissedEventsDetected(): number {
    return this.missedEventsDetected;
  }

  public getLastSequence(): number | null {
    return this.lastSequence;
  }

  public onReconcileRequested(listener: (reason: string) => void): () => void {
    this.reconcileListeners.add(listener);
    return () => {
      this.reconcileListeners.delete(listener);
    };
  }

  public triggerReconcile(reason: string): void {
    for (const listener of this.reconcileListeners) {
      try {
        listener(reason);
      } catch {}
    }
  }

  public getStatus(): CrmConnectionStatus {
    return this.status;
  }

  public getLastSyncedAt(): string | null {
    return this.lastSyncedAt;
  }

  private setStatus(next: CrmConnectionStatus): void {
    this.status = next;
    if (next === 'connected') {
      this.lastSyncedAt = new Date().toISOString();
    }
    for (const listener of this.statusListeners) {
      try {
        listener(this.status, this.lastSyncedAt);
      } catch {}
    }
  }

  public onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status, this.lastSyncedAt);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public subscribe(events: string[], handler: CrmEventHandler): () => void {
    for (const ev of events) {
      let set = this.eventListeners.get(ev);
      if (!set) {
        set = new Set();
        this.eventListeners.set(ev, set);
      }
      set.add(handler);
    }
    return () => {
      for (const ev of events) {
        const set = this.eventListeners.get(ev);
        if (set) {
          set.delete(handler);
          if (set.size === 0) this.eventListeners.delete(ev);
        }
      }
    };
  }

  public async connect(tenantKey?: string): Promise<void> {
    if (typeof window === 'undefined') return;
    if (tenantKey && this.activeTenantKey && this.activeTenantKey !== tenantKey) {
      this.disconnect();
    }
    if (tenantKey) this.activeTenantKey = tenantKey;

    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.intentionallyClosed = false;
    this.setStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    try {
      const ticket = await inboxService.createWsTicket();
      if (this.intentionallyClosed) return;
      const wsUrl = inboxService.getWsUrl(ticket);
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.intentionallyClosed) {
          ws.close();
          return;
        }
        const wasReconnecting = this.reconnectAttempt > 0;
        this.reconnectAttempt = 0;
        this.setStatus('connected');
        this.startHeartbeat();
        if (wasReconnecting) {
          this.triggerReconcile('reconnected');
        }
      };

      ws.onmessage = (ev) => {
        this.handleRawMessage(typeof ev.data === 'string' ? ev.data : String(ev.data || ''));
      };

      ws.onerror = () => {
        if (!this.intentionallyClosed) {
          this.setStatus('error');
        }
      };

      ws.onclose = () => {
        this.stopHeartbeat();
        this.ws = null;
        if (!this.intentionallyClosed) {
          this.scheduleReconnect();
        } else {
          this.setStatus('disconnected');
        }
      };
    } catch {
      if (!this.intentionallyClosed) {
        this.setStatus('error');
        this.scheduleReconnect();
      }
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.intentionallyClosed) return;
    this.reconnectAttempt += 1;
    const delay = Math.min(
      MAX_RECONNECT_MS,
      BASE_RECONNECT_MS * Math.pow(2, Math.min(this.reconnectAttempt - 1, 5))
    );
    this.setStatus('reconnecting');
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect(this.activeTenantKey || undefined);
    }, delay);
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
        } catch {}
      }
    }, 30_000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  public handleRawMessage(raw: string): boolean {
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return false;
    }

    if (parsed?.type !== 'crm:event') {
      return false;
    }

    const payload = parsed.data;
    if (!isValidCrmEventPayload(payload)) {
      return false;
    }

    if (this.seenEventIds.has(payload.eventId)) {
      return false; // Deduplicated
    }
    this.seenEventIds.add(payload.eventId);
    if (this.seenEventIds.size > MAX_SEEN_EVENT_IDS) {
      const first = this.seenEventIds.values().next().value;
      if (first) this.seenEventIds.delete(first);
    }

    if (typeof payload.sequence === 'number') {
      if (this.lastSequence !== null && payload.sequence > this.lastSequence + 1) {
        this.missedEventsDetected += payload.sequence - this.lastSequence - 1;
        this.triggerReconcile('sequence_gap');
      }
      if (this.lastSequence === null || payload.sequence > this.lastSequence) {
        this.lastSequence = payload.sequence;
      }
    }

    this.lastSyncedAt = new Date().toISOString();
    for (const listener of this.statusListeners) {
      try {
        listener(this.status, this.lastSyncedAt);
      } catch {}
    }

    const specific = this.eventListeners.get(payload.event);
    const wildcard = this.eventListeners.get('*');
    const handlers = new Set<CrmEventHandler>([
      ...(specific ? Array.from(specific) : []),
      ...(wildcard ? Array.from(wildcard) : []),
    ]);

    for (const handler of handlers) {
      try {
        handler(payload);
      } catch {}
    }
    return true;
  }

  public disconnect(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.reconnectAttempt = 0;
    this.setStatus('disconnected');
  }

  public resetForTest(): void {
    this.disconnect();
    this.seenEventIds.clear();
    this.eventListeners.clear();
    this.statusListeners.clear();
    this.reconcileListeners.clear();
    this.lastSyncedAt = null;
    this.activeTenantKey = null;
    this.lastSequence = null;
    this.missedEventsDetected = 0;
  }
}

export const crmRealtimeClient = new CrmRealtimeClient();
