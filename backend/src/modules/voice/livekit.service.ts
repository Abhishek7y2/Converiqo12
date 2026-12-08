import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { env } from '../../config/env';
import { BadRequestError } from '../../utils/errors';

export interface GenerateLiveKitTokenOptions {
  roomName: string;
  participantIdentity: string;
  participantName?: string;
  metadata?: Record<string, any>;
  ttl?: string; // e.g. '1h'
}

export class LiveKitService {
  private url: string;
  private apiKey: string;
  private apiSecret: string;
  private roomService: RoomServiceClient | null = null;

  constructor() {
    this.url = env.LIVEKIT_URL || '';
    this.apiKey = env.LIVEKIT_API_KEY || '';
    this.apiSecret = env.LIVEKIT_API_SECRET || '';

    if (this.isConfigured()) {
      try {
        this.roomService = new RoomServiceClient(this.url, this.apiKey, this.apiSecret);
      } catch (err) {
        console.warn('[LiveKitService] Failed to initialize RoomServiceClient:', err);
      }
    }
  }

  public isConfigured(): boolean {
    return Boolean(this.url && this.apiKey && this.apiSecret);
  }

  public getPublicConfig() {
    return {
      configured: this.isConfigured(),
      serverUrl: this.url,
      region: 'cloud',
    };
  }

  /**
   * Generates a signed participant token for browser/mobile WebRTC room join
   */
  public async generateParticipantToken(options: GenerateLiveKitTokenOptions): Promise<{ token: string; url: string }> {
    if (!this.isConfigured()) {
      throw new BadRequestError('LiveKit Cloud credentials are not configured on the server.');
    }

    const token = new AccessToken(this.apiKey, this.apiSecret, {
      identity: options.participantIdentity,
      name: options.participantName || options.participantIdentity,
      metadata: options.metadata ? JSON.stringify(options.metadata) : undefined,
      ttl: options.ttl || '1h',
    });

    token.addGrant({
      roomJoin: true,
      room: options.roomName,
      canPublish: true,
      canPublishData: true,
      canSubscribe: true,
    });

    const jwt = await token.toJwt();
    return {
      token: jwt,
      url: this.url,
    };
  }

  /**
   * Lists active rooms from LiveKit Cloud
   */
  public async listRooms() {
    if (!this.roomService) {
      throw new BadRequestError('LiveKit RoomServiceClient is not configured.');
    }
    return this.roomService.listRooms();
  }
}

export const liveKitService = new LiveKitService();
