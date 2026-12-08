import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Readable } from 'stream';
import type { S3Client } from '@aws-sdk/client-s3';
import { env } from '../../config/env';
import { prisma } from '../../config/database';
import { getGridFsBucket, isMongoConfigured } from '../../config/mongodb';

function loadS3Modules(): {
  s3Sdk: typeof import('@aws-sdk/client-s3');
  presigner: typeof import('@aws-sdk/s3-request-presigner');
} | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const s3Sdk = require('@aws-sdk/client-s3') as typeof import('@aws-sdk/client-s3');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const presigner = require('@aws-sdk/s3-request-presigner') as typeof import('@aws-sdk/s3-request-presigner');
    return { s3Sdk, presigner };
  } catch {
    return null;
  }
}

export interface RecordingUploadInput {
  tenantId?: string | null;
  callSid: string;
  recordingSid: string;
  recordingUrl: string;
}

export interface RecordingUploadResult {
  storageType: 's3' | 'mongodb' | 'local';
  bucket: string;
  key: string;
  playbackUrl: string;
}

export interface PlaygroundRecordingInput {
  tenantId?: string | null;
  callSid: string;
  audioBuffer: Buffer;
  mimeType?: string;
}

class RecordingStorageService {
  private s3Client: S3Client | null = null;

  private getBucket(): string {
    return (
      process.env.AWS_S3_BUCKET ||
      process.env.S3_BUCKET ||
      process.env.S3_BUCKET_NAME ||
      'converiqo-audio-recordings'
    );
  }

  private getClient(): { client: S3Client; s3Sdk: typeof import('@aws-sdk/client-s3'); presigner: typeof import('@aws-sdk/s3-request-presigner') } | null {
    const mods = loadS3Modules();
    if (!mods) return null;
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    const region = process.env.AWS_REGION || 'ap-south-1';
    if (!accessKeyId || !secretAccessKey) return null;

    if (!this.s3Client) {
      this.s3Client = new mods.s3Sdk.S3Client({
        region,
        credentials: { accessKeyId, secretAccessKey },
      });
    }
    return { client: this.s3Client, s3Sdk: mods.s3Sdk, presigner: mods.presigner };
  }

  public async uploadTwilioRecording(input: RecordingUploadInput): Promise<RecordingUploadResult> {
    const accountSid = env.TWILIO_ACCOUNT_SID;
    const authToken = env.TWILIO_AUTH_TOKEN;
    const downloadUrl = input.recordingUrl.endsWith('.mp3')
      ? input.recordingUrl
      : `${input.recordingUrl}.mp3`;

    const headers: Record<string, string> = {};
    if (accountSid && authToken) {
      headers.Authorization = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`;
    }

    const res = await fetch(downloadUrl, { headers });
    if (!res.ok) {
      throw new Error(`Failed to fetch Twilio recording (${res.status})`);
    }
    const arrayBuf = await res.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuf);

    const safeTenant = (input.tenantId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
    const key = `tenants/${safeTenant}/call-recordings/${input.callSid}/${input.recordingSid}.mp3`;
    const bucket = this.getBucket();
    const s3Ctx = this.getClient();

    if (s3Ctx) {
      try {
        await s3Ctx.client.send(
          new s3Ctx.s3Sdk.PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: audioBuffer,
            ContentType: 'audio/mpeg',
          })
        );
        const playbackUrl = await this.getPresignedUrl(bucket, key);
        return {
          storageType: 's3',
          bucket,
          key,
          playbackUrl,
        };
      } catch (err) {
        console.warn('[RecordingStorage] S3 upload failed, falling back to GridFS:', err);
      }
    }

    if (isMongoConfigured()) {
      try {
        const bucket = await getGridFsBucket('call_recordings');
        const existing = await bucket.find({ filename: key }).toArray();
        for (const f of existing) {
          await bucket.delete(f._id).catch(() => {});
        }
        await new Promise<void>((resolve, reject) => {
          const uploadStream = bucket.openUploadStream(key, {
            metadata: {
              tenantId: safeTenant,
              callSid: input.callSid,
              recordingSid: input.recordingSid,
              contentType: 'audio/mpeg',
            },
          });
          uploadStream.on('finish', () => resolve());
          uploadStream.on('error', reject);
          Readable.from(audioBuffer).pipe(uploadStream);
        });
        return {
          storageType: 'mongodb',
          bucket: 'call_recordings',
          key,
          playbackUrl: `/api/v1/voice/recordings/stream?key=${encodeURIComponent(key)}`,
        };
      } catch (err) {
        console.warn('[RecordingStorage] MongoDB GridFS upload failed:', err);
      }
    }

    if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
      const localPath = path.resolve(process.cwd(), 'uploads', key);
      await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
      await fs.promises.writeFile(localPath, audioBuffer);
      return {
        storageType: 'local',
        bucket: 'local',
        key,
        playbackUrl: downloadUrl,
      };
    }

    throw new Error('No recording storage backend available (S3 and GridFS failed; local disk disabled outside development)');
  }

  public async uploadPlaygroundRecording(input: PlaygroundRecordingInput): Promise<RecordingUploadResult> {
    return this.uploadRawCallRecording({ ...input, fileStem: 'recording' });
  }

  public async uploadStreamRecording(input: PlaygroundRecordingInput): Promise<RecordingUploadResult> {
    return this.uploadRawCallRecording({ ...input, fileStem: 'stream-mix' });
  }

  private async uploadRawCallRecording(
    input: PlaygroundRecordingInput & { fileStem: string }
  ): Promise<RecordingUploadResult> {
    const safeTenant = (input.tenantId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
    const safeCallSid = (input.callSid || `PLG-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
    const mime = (input.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
    const ext = mime.includes('mp4') || mime.includes('m4a')
      ? 'mp4'
      : mime.includes('mpeg') || mime.includes('mp3')
      ? 'mp3'
      : mime.includes('ogg')
      ? 'ogg'
      : mime.includes('wav')
      ? 'wav'
      : 'webm';
    const key = `tenants/${safeTenant}/call-recordings/${safeCallSid}/${input.fileStem}.${ext}`;
    const playbackUrl = `/api/v1/voice/recordings/stream?key=${encodeURIComponent(key)}`;

    if (isMongoConfigured()) {
      try {
        const bucket = await getGridFsBucket('call_recordings');
        // Remove any previous recording with the same filename/key
        const existing = await bucket.find({ filename: key }).toArray();
        for (const f of existing) {
          await bucket.delete(f._id).catch(() => {});
        }
        await new Promise<void>((resolve, reject) => {
          const uploadStream = bucket.openUploadStream(key, {
            metadata: {
              tenantId: safeTenant,
              callSid: safeCallSid,
              contentType: mime || 'audio/webm',
            },
          });
          uploadStream.on('finish', () => resolve());
          uploadStream.on('error', reject);
          Readable.from(input.audioBuffer).pipe(uploadStream);
        });
        return {
          storageType: 'mongodb',
          bucket: 'call_recordings',
          key,
          playbackUrl,
        };
      } catch (err) {
        console.warn('[RecordingStorage] MongoDB GridFS upload failed, falling back:', err);
      }
    }

    const s3Ctx = this.getClient();
    const s3Bucket = this.getBucket();
    if (s3Ctx) {
      try {
        await s3Ctx.client.send(
          new s3Ctx.s3Sdk.PutObjectCommand({
            Bucket: s3Bucket,
            Key: key,
            Body: input.audioBuffer,
            ContentType: mime || 'audio/webm',
          })
        );
        return {
          storageType: 's3',
          bucket: s3Bucket,
          key,
          playbackUrl,
        };
      } catch (err) {
        console.warn('[RecordingStorage] S3 upload failed, falling back to local storage:', err);
      }
    }

    const localPath = path.resolve(process.cwd(), 'uploads', key);
    await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
    await fs.promises.writeFile(localPath, input.audioBuffer);
    return {
      storageType: 'local',
      bucket: 'local',
      key,
      playbackUrl,
    };
  }

  /**
   * Synchronizes archived recording metadata onto InboxConversation, InboxActivity, and CRM Lead.
   */
  public async syncCallRecordingMetadata(input: {
    tenantId?: string | null;
    callSid: string;
    uploadRes: RecordingUploadResult;
    recordingDurationSec?: number;
    recordingSid?: string;
    twilioRecordingUrl?: string;
    source?: 'twilio-callback' | 'stream-mix' | 'playground';
    skipIfTwilioExists?: boolean;
  }): Promise<void> {
    const streamPath = `/api/v1/voice/recordings/stream?key=${encodeURIComponent(input.uploadRes.key)}`;
    const conv = await prisma.inboxConversation
      .findFirst({
        where: { channel: 'CALL', channelConversationId: input.callSid },
        select: { id: true, tenantId: true, participantPhone: true, metadata: true },
      })
      .catch(() => null);

    const tenantId = conv?.tenantId || input.tenantId || null;
    const convMeta =
      conv?.metadata && typeof conv.metadata === 'object'
        ? (conv.metadata as Record<string, any>)
        : {};

    if (input.skipIfTwilioExists && convMeta.recordingSid && convMeta.recordingSource === 'twilio-callback') {
      return;
    }

    if (conv) {
      await prisma.inboxConversation
        .update({
          where: { id: conv.id },
          data: {
            metadata: {
              ...convMeta,
              callSid: input.callSid,
              recordingStorageType: input.uploadRes.storageType,
              recordingBucket: input.uploadRes.bucket,
              recordingKey: input.uploadRes.key,
              s3Key: input.uploadRes.key,
              recordingUrl: streamPath,
              ...(input.recordingSid ? { recordingSid: input.recordingSid } : {}),
              ...(input.source ? { recordingSource: input.source } : {}),
              ...(input.recordingDurationSec && input.recordingDurationSec > 0
                ? { durationSeconds: input.recordingDurationSec }
                : {}),
            },
          },
        })
        .catch(() => {});

      await prisma.inboxActivity
        .create({
          data: {
            tenantId: conv.tenantId,
            conversationId: conv.id,
            channel: 'CALL',
            activityType: 'SYSTEM',
            direction: 'INBOUND',
            senderType: 'SYSTEM',
            body: `Call recording archived (${input.recordingDurationSec || 0}s)`,
            metadata: {
              callSid: input.callSid,
              ...(input.recordingSid ? { recordingSid: input.recordingSid } : {}),
              recordingDurationSec: input.recordingDurationSec || 0,
              storageType: input.uploadRes.storageType,
              s3Bucket: input.uploadRes.bucket,
              s3Key: input.uploadRes.key,
              recordingKey: input.uploadRes.key,
              recordingUrl: streamPath,
              recordingSource: input.source || 'twilio-callback',
              ...(input.twilioRecordingUrl ? { twilioRecordingUrl: input.twilioRecordingUrl } : {}),
            },
          },
        })
        .catch(() => {});
    }

    const recentLeads = await prisma.lead
      .findMany({
        where: tenantId ? { tenantId } : undefined,
        orderBy: { createdAt: 'desc' },
        take: 40,
      })
      .catch(() => []);

    const digits10 = String(conv?.participantPhone || '').replace(/\D/g, '').slice(-10);
    const matchedLead =
      recentLeads.find((l) => {
        try {
          const m = typeof l.metadata === 'string' ? JSON.parse(l.metadata) : (l.metadata as any);
          return m && m.callSid === input.callSid;
        } catch {
          return false;
        }
      }) ||
      (digits10.length >= 7
        ? recentLeads.find((l) => String(l.phone || '').replace(/\D/g, '').slice(-10) === digits10)
        : undefined);

    if (matchedLead) {
      let prevMeta: Record<string, any> = {};
      try {
        prevMeta =
          typeof matchedLead.metadata === 'string'
            ? JSON.parse(matchedLead.metadata)
            : (matchedLead.metadata as any) || {};
      } catch {}
      if (input.skipIfTwilioExists && prevMeta.recordingSid && prevMeta.recordingSource === 'twilio-callback') {
        return;
      }
      await prisma.lead
        .update({
          where: { id: matchedLead.id },
          data: {
            metadata: JSON.stringify({
              ...prevMeta,
              recordingStorageType: input.uploadRes.storageType,
              recordingBucket: input.uploadRes.bucket,
              recordingKey: input.uploadRes.key,
              recordingUrl: streamPath,
              ...(input.recordingSid ? { recordingSid: input.recordingSid } : {}),
              ...(input.source ? { recordingSource: input.source } : {}),
              ...(input.recordingDurationSec && input.recordingDurationSec > 0
                ? { durationSeconds: input.recordingDurationSec }
                : {}),
            }),
          },
        })
        .catch(() => {});
    }
  }

  /**
   * Uploads a Voice Agent profile image to AWS S3 (primary), with GridFS / local fallback.
   */
  public async uploadAgentAvatar(input: {
    tenantId?: string | null;
    buffer: Buffer;
    mimeType?: string;
  }): Promise<{ storageType: 's3' | 'mongodb' | 'local'; bucket: string; key: string; avatarUrl: string }> {
    const safeTenant = (input.tenantId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
    const mime = (input.mimeType || 'image/png').split(';')[0].trim().toLowerCase();
    const ext = mime.includes('jpeg') || mime.includes('jpg')
      ? 'jpg'
      : mime.includes('webp')
      ? 'webp'
      : 'png';
    const key = `tenants/${safeTenant}/agent-avatars/${crypto.randomUUID()}.${ext}`;
    const streamFallbackUrl = `/api/v1/voice/recordings/stream?key=${encodeURIComponent(key)}`;

    const s3Ctx = this.getClient();
    const s3Bucket = this.getBucket();
    if (s3Ctx) {
      try {
        await s3Ctx.client.send(
          new s3Ctx.s3Sdk.PutObjectCommand({
            Bucket: s3Bucket,
            Key: key,
            Body: input.buffer,
            ContentType: mime || 'image/png',
          })
        );
        const presigned = await this.getPresignedUrl(s3Bucket, key);
        return {
          storageType: 's3',
          bucket: s3Bucket,
          key,
          avatarUrl: presigned || streamFallbackUrl,
        };
      } catch (err) {
        console.warn('[RecordingStorage] S3 avatar upload failed, falling back:', err);
      }
    }

    if (isMongoConfigured()) {
      try {
        const bucket = await getGridFsBucket('call_recordings');
        await new Promise<void>((resolve, reject) => {
          const uploadStream = bucket.openUploadStream(key, {
            metadata: { tenantId: safeTenant, contentType: mime || 'image/png' },
          });
          uploadStream.on('finish', () => resolve());
          uploadStream.on('error', reject);
          Readable.from(input.buffer).pipe(uploadStream);
        });
        return {
          storageType: 'mongodb',
          bucket: 'call_recordings',
          key,
          avatarUrl: streamFallbackUrl,
        };
      } catch (err) {
        console.warn('[RecordingStorage] MongoDB GridFS avatar upload failed, falling back:', err);
      }
    }

    const localPath = path.resolve(process.cwd(), 'uploads', key);
    await fs.promises.mkdir(path.dirname(localPath), { recursive: true });
    await fs.promises.writeFile(localPath, input.buffer);
    return {
      storageType: 'local',
      bucket: 'local',
      key,
      avatarUrl: streamFallbackUrl,
    };
  }

  public async getRecordingFile(key: string): Promise<{ buffer: Buffer; contentType: string; filename: string } | null> {
    const cleanKey = (key || '').replace(/^\/+/, '');
    if (!cleanKey || cleanKey.includes('..')) return null;

    const ext = path.extname(cleanKey).toLowerCase();
    const contentType =
      ext === '.mp3'
        ? 'audio/mpeg'
        : ext === '.mp4' || ext === '.m4a'
        ? 'audio/mp4'
        : ext === '.ogg'
        ? 'audio/ogg'
        : ext === '.wav'
        ? 'audio/wav'
        : ext === '.png'
        ? 'image/png'
        : ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
        ? 'image/webp'
        : 'audio/webm';
    const filename = path.basename(cleanKey) || `recording${ext || '.webm'}`;

    if (isMongoConfigured()) {
      try {
        const bucket = await getGridFsBucket('call_recordings');
        const files = await bucket.find({ filename: cleanKey }).sort({ uploadDate: -1 }).limit(1).toArray();
        if (files.length > 0) {
          const chunks: Buffer[] = [];
          await new Promise<void>((resolve, reject) => {
            const downloadStream = bucket.openDownloadStream(files[0]._id);
            downloadStream.on('data', (c: Buffer) => chunks.push(c));
            downloadStream.on('end', () => resolve());
            downloadStream.on('error', reject);
          });
          const metaType = (files[0].metadata as any)?.contentType;
          return {
            buffer: Buffer.concat(chunks),
            contentType: metaType || contentType,
            filename,
          };
        }
      } catch (err) {
        console.warn('[RecordingStorage] MongoDB GridFS read failed:', err);
      }
    }

    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const localPath = path.resolve(uploadsRoot, cleanKey);
    if (localPath.startsWith(uploadsRoot + path.sep) && fs.existsSync(localPath)) {
      const buffer = await fs.promises.readFile(localPath);
      return { buffer, contentType, filename };
    }

    const s3Ctx = this.getClient();
    const s3Bucket = this.getBucket();
    if (s3Ctx) {
      try {
        const res = await s3Ctx.client.send(
          new s3Ctx.s3Sdk.GetObjectCommand({ Bucket: s3Bucket, Key: cleanKey })
        );
        if (res.Body) {
          const bytes = await res.Body.transformToByteArray();
          return {
            buffer: Buffer.from(bytes),
            contentType: res.ContentType || contentType,
            filename,
          };
        }
      } catch {
        // Ignore and return null
      }
    }

    return null;
  }

  public async getPresignedUrl(bucket: string, key: string): Promise<string> {
    const s3Ctx = this.getClient();
    if (!s3Ctx || !bucket || bucket === 'local') return '';
    try {
      return await s3Ctx.presigner.getSignedUrl(
        s3Ctx.client,
        new s3Ctx.s3Sdk.GetObjectCommand({ Bucket: bucket, Key: key }),
        { expiresIn: 3600 }
      );
    } catch {
      return '';
    }
  }

  public async deleteExpiredTenantRecordings(opts: {
    tenantId: string;
    cutoffDate: Date;
    dryRun?: boolean;
    limit?: number;
    s3Override?: {
      listObjects: (prefix: string) => Promise<Array<{ key: string; lastModified: Date }>>;
      deleteObjects: (keys: string[]) => Promise<void>;
    };
    gridFsOverride?: {
      findExpired: (prefix: string, cutoffDate: Date, limit: number) => Promise<Array<{ id: unknown; filename: string }>>;
      deleteFile: (id: unknown) => Promise<void>;
    };
  }): Promise<{ s3Deleted: number; gridFsDeleted: number; dryRun: boolean }> {
    const safeTenant = opts.tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!safeTenant) {
      throw new Error('Invalid tenantId for retention purge');
    }
    const prefix = `tenants/${safeTenant}/`;
    const limit = opts.limit ?? 500;
    const dryRun = Boolean(opts.dryRun);
    let s3Deleted = 0;
    let gridFsDeleted = 0;

    // 1) S3 batch delete strictly within tenants/<tenant>/ prefix
    if (opts.s3Override) {
      const items = await opts.s3Override.listObjects(prefix);
      const expiredKeys = items
        .filter((item) => item.key.startsWith(prefix) && item.lastModified < opts.cutoffDate)
        .slice(0, limit)
        .map((item) => item.key);
      if (!dryRun && expiredKeys.length > 0) {
        await opts.s3Override.deleteObjects(expiredKeys);
      }
      s3Deleted = expiredKeys.length;
    } else {
      const s3Ctx = this.getClient();
      const s3Bucket = this.getBucket();
      if (s3Ctx) {
        try {
          const listRes = await s3Ctx.client.send(
            new s3Ctx.s3Sdk.ListObjectsV2Command({
              Bucket: s3Bucket,
              Prefix: prefix,
              MaxKeys: limit,
            })
          );
          const expiredKeys = (listRes.Contents || [])
            .filter(
              (obj) =>
                obj.Key &&
                obj.Key.startsWith(prefix) &&
                obj.LastModified &&
                obj.LastModified < opts.cutoffDate
            )
            .map((obj) => ({ Key: obj.Key! }));
          if (!dryRun && expiredKeys.length > 0) {
            await s3Ctx.client.send(
              new s3Ctx.s3Sdk.DeleteObjectsCommand({
                Bucket: s3Bucket,
                Delete: { Objects: expiredKeys, Quiet: true },
              })
            );
          }
          s3Deleted = expiredKeys.length;
        } catch (err) {
          console.warn('[RecordingStorage] S3 retention purge failed:', err);
        }
      }
    }

    // 2) MongoDB GridFS delete strictly within tenants/<tenant>/ prefix
    if (opts.gridFsOverride) {
      const files = await opts.gridFsOverride.findExpired(prefix, opts.cutoffDate, limit);
      const safeFiles = files.filter((f) => f.filename.startsWith(prefix)).slice(0, limit);
      if (!dryRun) {
        for (const f of safeFiles) {
          await opts.gridFsOverride.deleteFile(f.id);
        }
      }
      gridFsDeleted = safeFiles.length;
    } else if (isMongoConfigured()) {
      try {
        const bucket = await getGridFsBucket('call_recordings');
        const files = await bucket
          .find({
            filename: { $regex: `^${prefix}` },
            uploadDate: { $lt: opts.cutoffDate },
          })
          .limit(limit)
          .toArray();
        const safeFiles = files.filter((f) => String(f.filename || '').startsWith(prefix));
        if (!dryRun) {
          for (const f of safeFiles) {
            await bucket.delete(f._id).catch(() => {});
          }
        }
        gridFsDeleted = safeFiles.length;
      } catch (err) {
        console.warn('[RecordingStorage] GridFS retention purge failed:', err);
      }
    }

    return { s3Deleted, gridFsDeleted, dryRun };
  }
}

export const recordingStorageService = new RecordingStorageService();
