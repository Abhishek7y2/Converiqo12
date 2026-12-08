import { crmEventBus } from '../events/crm-event-bus';

export interface ReminderDeliveryResult {
  delivered: boolean;
  channel: string;
  externalId?: string;
  error?: string;
}

export interface ReminderDeliveryProvider {
  deliver(reminder: {
    id: string;
    tenantId: string;
    channel: string;
    message?: string | null;
    followUpId?: string | null;
    appointmentId?: string | null;
    taskId?: string | null;
    idempotencyKey: string;
  }): Promise<ReminderDeliveryResult>;
}

export class ReminderDeliveryRegistry {
  private providers = new Map<string, ReminderDeliveryProvider>();
  private deliveredKeys = new Set<string>();

  constructor() {
    const inAppProvider: ReminderDeliveryProvider = {
      deliver: async (reminder) => {
        const published = crmEventBus.publish({
          tenantId: reminder.tenantId,
          event: 'crm.reminder.sent',
          entityId: reminder.id,
          entityType: 'reminder',
          dedupeKey: reminder.idempotencyKey,
          data: {
            channel: reminder.channel,
            followUpId: reminder.followUpId || null,
            appointmentId: reminder.appointmentId || null,
            taskId: reminder.taskId || null,
          },
        });
        if (!published) {
          return {
            delivered: false,
            channel: reminder.channel,
            error: 'IN_APP_EVENT_BUS_REJECTED_OR_DUPLICATE',
          };
        }
        return {
          delivered: true,
          channel: reminder.channel,
          externalId: published.eventId,
        };
      },
    };
    this.providers.set('IN_APP', inAppProvider);
    this.providers.set('WEBSOCKET', inAppProvider);
  }

  public registerProvider(channel: string, provider: ReminderDeliveryProvider): void {
    this.providers.set(channel.toUpperCase(), provider);
  }

  public hasDelivered(idempotencyKey: string): boolean {
    return this.deliveredKeys.has(idempotencyKey);
  }

  public markDelivered(idempotencyKey: string): void {
    this.deliveredKeys.add(idempotencyKey);
    if (this.deliveredKeys.size > 5000) {
      const first = this.deliveredKeys.values().next().value;
      if (first) this.deliveredKeys.delete(first);
    }
  }

  public getProvider(channel: string): ReminderDeliveryProvider | null {
    return this.providers.get((channel || 'IN_APP').toUpperCase()) || null;
  }

  public resetForTest(): void {
    this.deliveredKeys.clear();
  }
}

export const reminderDeliveryRegistry = new ReminderDeliveryRegistry();

export function computeReminderBackoffMs(retryCount: number, baseMs = 30_000): number {
  return Math.min(30 * 60_000, baseMs * Math.pow(2, Math.max(0, retryCount)));
}
