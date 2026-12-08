import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import type { S3Client } from '@aws-sdk/client-s3';
import { env } from '../../../config/env';
import { getGridFsBucket, getMongoDb, isMongoConfigured } from '../../../config/mongodb';

function loadS3Sdk(): typeof import('@aws-sdk/client-s3') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@aws-sdk/client-s3') as typeof import('@aws-sdk/client-s3');
  } catch {
    return null;
  }
}

export interface StorageAdapter {
  save(tenantId: string, documentId: string, filename: string, buffer: Buffer, contentType: string): Promise<string>;
  get(storageKey: string): Promise<Buffer | null>;
  delete(storageKey: string): Promise<boolean>;
  sanitizeFileName(filename: string): string;
  generateKey(tenantId: string, documentId: string, filename: string): string;
}

export class LocalStorageAdapter implements StorageAdapter {
  private baseDir: string;

  constructor(customBaseDir?: string) {
    this.baseDir = customBaseDir || env.UPLOAD_STORAGE_PATH || path.resolve(process.cwd(), 'uploads');
  }

  public sanitizeFileName(filename: string): string {
    const ext = path.extname(filename);
    const base = path.basename(filename, ext);
    // Replace non-alphanumeric with hyphen, collapse hyphens
    const cleanBase = base.replace(/[^a-zA-Z0-9_\s-]/g, '').trim().replace(/[\s-]+/g, '-');
    return `${cleanBase || 'document'}${ext.toLowerCase()}`;
  }

  public generateKey(tenantId: string, documentId: string, filename: string): string {
    const cleanName = this.sanitizeFileName(filename);
    // Strict tenant-isolated path
    return `tenants/${tenantId}/knowledge/${documentId}/${cleanName}`;
  }

  private resolveContainedPath(storageKey: string): string {
    const resolvedBase = path.resolve(this.baseDir);
    const fullPath = path.resolve(resolvedBase, storageKey);
    const basePrefix = resolvedBase.endsWith(path.sep) ? resolvedBase : `${resolvedBase}${path.sep}`;
    if (!fullPath.startsWith(basePrefix)) {
      throw new Error('Security Error: Path traversal detected in storage key');
    }
    return fullPath;
  }

  public async save(
    tenantId: string,
    documentId: string,
    filename: string,
    buffer: Buffer,
    _contentType: string
  ): Promise<string> {
    const storageKey = this.generateKey(tenantId, documentId, filename);
    const fullPath = this.resolveContainedPath(storageKey);

    await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.promises.writeFile(fullPath, buffer);
    return storageKey;
  }

  public async get(storageKey: string): Promise<Buffer | null> {
    const fullPath = this.resolveContainedPath(storageKey);

    try {
      return await fs.promises.readFile(fullPath);
    } catch (err: any) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  }

  public async delete(storageKey: string): Promise<boolean> {
    const fullPath = this.resolveContainedPath(storageKey);

    try {
      await fs.promises.unlink(fullPath);
      // Attempt to clean up parent directory if empty
      const parent = path.dirname(fullPath);
      const files = await fs.promises.readdir(parent).catch(() => []);
      if (files.length === 0) {
        await fs.promises.rmdir(parent).catch(() => {});
      }
      return true;
    } catch (err: any) {
      if (err.code === 'ENOENT') return true;
      return false;
    }
  }
}

export class S3StorageAdapter implements StorageAdapter {
  private s3: S3Client | null = null;
  private sdk: typeof import('@aws-sdk/client-s3') | null = null;
  private bucket: string;
  private localFallback = new LocalStorageAdapter();

  constructor() {
    this.sdk = loadS3Sdk();
    if (this.sdk && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
      this.s3 = new this.sdk.S3Client({
        region: env.AWS_REGION || 'ap-south-1',
        credentials: {
          accessKeyId: env.AWS_ACCESS_KEY_ID,
          secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
        },
      });
    }
    this.bucket = env.AWS_S3_BUCKET || env.S3_BUCKET || 'docunexa-documents-2026-unique';
  }

  public sanitizeFileName(filename: string): string {
    const ext = path.extname(filename);
    const base = path.basename(filename, ext);
    const cleanBase = base.replace(/[^a-zA-Z0-9_\s-]/g, '').trim().replace(/[\s-]+/g, '-');
    return `${cleanBase || 'document'}${ext.toLowerCase()}`;
  }

  public generateKey(tenantId: string, documentId: string, filename: string): string {
    const cleanName = this.sanitizeFileName(filename);
    return `tenants/${tenantId}/knowledge/${documentId}/${cleanName}`;
  }

  public async save(
    tenantId: string,
    documentId: string,
    filename: string,
    buffer: Buffer,
    contentType: string
  ): Promise<string> {
    if (!this.s3 || !this.sdk) {
      return this.localFallback.save(tenantId, documentId, filename, buffer, contentType);
    }
    const storageKey = this.generateKey(tenantId, documentId, filename);
    await this.s3.send(
      new this.sdk.PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: contentType,
      })
    );
    return storageKey;
  }

  public async get(storageKey: string): Promise<Buffer | null> {
    if (!this.s3 || !this.sdk) {
      return this.localFallback.get(storageKey);
    }
    try {
      const data = await this.s3.send(
        new this.sdk.GetObjectCommand({
          Bucket: this.bucket,
          Key: storageKey,
        })
      );
      if (!data.Body) return null;
      const bytes = await data.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (err: any) {
      if (err?.name === 'NoSuchKey' || err?.$metadata?.httpStatusCode === 404) return null;
      throw err;
    }
  }

  public async delete(storageKey: string): Promise<boolean> {
    if (!this.s3 || !this.sdk) {
      return this.localFallback.delete(storageKey);
    }
    try {
      await this.s3.send(
        new this.sdk.DeleteObjectCommand({
          Bucket: this.bucket,
          Key: storageKey,
        })
      );
      return true;
    } catch {
      return false;
    }
  }
}

export class MongoGridFsStorageAdapter implements StorageAdapter {
  private localFallback: LocalStorageAdapter;

  constructor() {
    this.localFallback = new LocalStorageAdapter();
  }

  public sanitizeFileName(filename: string): string {
    return this.localFallback.sanitizeFileName(filename);
  }

  public generateKey(tenantId: string, documentId: string, filename: string): string {
    return this.localFallback.generateKey(tenantId, documentId, filename);
  }

  public async save(
    tenantId: string,
    documentId: string,
    filename: string,
    buffer: Buffer,
    contentType: string
  ): Promise<string> {
    const storageKey = this.generateKey(tenantId, documentId, filename);
    if (!isMongoConfigured()) {
      return this.localFallback.save(tenantId, documentId, filename, buffer, contentType);
    }

    try {
      const bucket = await getGridFsBucket('knowledge_pdfs');
      const db = await getMongoDb();

      // Remove any stale file with the same storageKey before uploading
      const existing = await bucket.find({ 'metadata.storageKey': storageKey }).toArray();
      for (const file of existing) {
        await bucket.delete(file._id).catch(() => {});
      }

      const uploadStream = bucket.openUploadStream(this.sanitizeFileName(filename), {
        metadata: {
          tenantId,
          documentId,
          storageKey,
          contentType,
          originalFilename: filename,
        },
      });

      await new Promise<void>((resolve, reject) => {
        Readable.from(buffer)
          .pipe(uploadStream)
          .on('error', reject)
          .on('finish', () => resolve());
      });

      await db.collection('knowledge_documents_meta').updateOne(
        { tenantId, documentId },
        {
          $set: {
            tenantId,
            documentId,
            storageKey,
            gridFsFileId: uploadStream.id,
            fileName: this.sanitizeFileName(filename),
            contentType,
            sizeBytes: buffer.length,
            updatedAt: new Date(),
          },
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true }
      );

      return storageKey;
    } catch (err) {
      console.warn('[MongoGridFsStorageAdapter] Falling back to local storage:', (err as Error).message);
      return this.localFallback.save(tenantId, documentId, filename, buffer, contentType);
    }
  }

  public async get(storageKey: string): Promise<Buffer | null> {
    if (!isMongoConfigured()) {
      return this.localFallback.get(storageKey);
    }

    try {
      const bucket = await getGridFsBucket('knowledge_pdfs');
      const files = await bucket.find({ 'metadata.storageKey': storageKey }).limit(1).toArray();
      if (files.length === 0) {
        return this.localFallback.get(storageKey);
      }

      const chunks: Buffer[] = [];
      const downloadStream = bucket.openDownloadStream(files[0]._id);
      await new Promise<void>((resolve, reject) => {
        downloadStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        downloadStream.on('error', reject);
        downloadStream.on('end', () => resolve());
      });

      return Buffer.concat(chunks);
    } catch {
      return this.localFallback.get(storageKey);
    }
  }

  public async delete(storageKey: string): Promise<boolean> {
    let deleted = false;
    if (isMongoConfigured()) {
      try {
        const bucket = await getGridFsBucket('knowledge_pdfs');
        const db = await getMongoDb();
        const files = await bucket.find({ 'metadata.storageKey': storageKey }).toArray();
        for (const file of files) {
          await bucket.delete(file._id);
          deleted = true;
        }
        await db.collection('knowledge_documents_meta').deleteMany({ storageKey });
      } catch {
        // Ignore Mongo cleanup errors and continue to local fallback
      }
    }

    const localDeleted = await this.localFallback.delete(storageKey).catch(() => false);
    return deleted || localDeleted;
  }
}

function createDefaultStorageAdapter(): StorageAdapter {
  if (process.env.VITEST || env.NODE_ENV === 'test') {
    return new LocalStorageAdapter();
  }
  if (env.STORAGE_DRIVER === 'mongodb' && isMongoConfigured()) {
    return new MongoGridFsStorageAdapter();
  }
  if (env.STORAGE_DRIVER === 's3' && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
    return new S3StorageAdapter();
  }
  return new LocalStorageAdapter();
}

export const storageAdapter: StorageAdapter = createDefaultStorageAdapter();
