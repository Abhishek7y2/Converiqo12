import crypto from 'crypto';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors';
import {
  CreateCredentialInput,
  RotateCredentialInput,
  UpdateCredentialInput,
} from './vault.schema';

export interface SafeCredentialView {
  id: string;
  tenantId: string;
  provider: string;
  label: string;
  maskedHint: string;
  keyVersion: number;
  isActive: boolean;
  lastValidatedAt: Date | null;
  lastRotatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export class VaultService {
  /**
   * Resolves the 32-byte master key from VAULT_MASTER_KEY.
   * Fails closed if missing or insufficiently sized.
   */
  private getMasterKey(): { key: Buffer; version: number } {
    const raw = (process.env.VAULT_MASTER_KEY || '').trim();
    if (!raw) {
      throw new BadRequestError(
        'Credential Vault unavailable: VAULT_MASTER_KEY is not configured on the server.'
      );
    }

    let key: Buffer;
    if (/^[a-fA-F0-9]{64}$/.test(raw)) {
      key = Buffer.from(raw, 'hex');
    } else if (Buffer.byteLength(raw, 'utf8') >= 32) {
      key = Buffer.from(raw, 'utf8').subarray(0, 32);
    } else {
      throw new BadRequestError(
        'Credential Vault misconfigured: VAULT_MASTER_KEY must be at least 32 bytes (or 64 hex chars).'
      );
    }

    const version = Number(process.env.VAULT_KEY_VERSION || env.VAULT_KEY_VERSION || 1);
    return { key, version };
  }

  private maskSecretPayload(secret: Record<string, string>): string {
    const primaryKey =
      secret.accessToken ||
      secret.apiKey ||
      secret.authToken ||
      secret.secret ||
      Object.values(secret)[0] ||
      '';
    if (!primaryKey || primaryKey.length <= 8) {
      return '****';
    }
    return `${primaryKey.slice(0, 4)}...${primaryKey.slice(-4)}`;
  }

  /**
   * Envelope-encrypts a secret record using a fresh per-record 256-bit DEK
   * encrypted under the master key (AES-256-GCM).
   */
  private envelopeEncrypt(secret: Record<string, string>) {
    const { key: masterKey, version } = this.getMasterKey();
    const dek = crypto.randomBytes(32);

    // 1. Encrypt payload with DEK
    const payloadIv = crypto.randomBytes(12);
    const payloadCipher = crypto.createCipheriv('aes-256-gcm', dek, payloadIv);
    const plaintext = Buffer.from(JSON.stringify(secret), 'utf8');
    const encryptedPayload = Buffer.concat([
      payloadCipher.update(plaintext),
      payloadCipher.final(),
    ]).toString('base64');
    const authTag = payloadCipher.getAuthTag().toString('hex');

    // 2. Encrypt DEK with Master Key
    const dekIv = crypto.randomBytes(12);
    const dekCipher = crypto.createCipheriv('aes-256-gcm', masterKey, dekIv);
    const encryptedDek = Buffer.concat([dekCipher.update(dek), dekCipher.final()]).toString(
      'base64'
    );
    const dekAuthTag = dekCipher.getAuthTag().toString('hex');

    // Zeroize plaintext DEK buffer in memory
    dek.fill(0);

    return {
      encryptedDek,
      encryptedPayload,
      iv: payloadIv.toString('hex'),
      authTag,
      dekIv: dekIv.toString('hex'),
      dekAuthTag,
      keyVersion: version,
      maskedHint: this.maskSecretPayload(secret),
    };
  }

  private envelopeDecrypt(record: {
    encryptedDek: string;
    encryptedPayload: string;
    iv: string;
    authTag: string;
    dekIv: string;
    dekAuthTag: string;
  }): Record<string, string> {
    const { key: masterKey } = this.getMasterKey();

    // 1. Decrypt DEK using Master Key
    const dekDecipher = crypto.createDecipheriv(
      'aes-256-gcm',
      masterKey,
      Buffer.from(record.dekIv, 'hex')
    );
    dekDecipher.setAuthTag(Buffer.from(record.dekAuthTag, 'hex'));
    const dek = Buffer.concat([
      dekDecipher.update(Buffer.from(record.encryptedDek, 'base64')),
      dekDecipher.final(),
    ]);

    try {
      // 2. Decrypt payload using DEK
      const payloadDecipher = crypto.createDecipheriv(
        'aes-256-gcm',
        dek,
        Buffer.from(record.iv, 'hex')
      );
      payloadDecipher.setAuthTag(Buffer.from(record.authTag, 'hex'));
      const plaintext = Buffer.concat([
        payloadDecipher.update(Buffer.from(record.encryptedPayload, 'base64')),
        payloadDecipher.final(),
      ]).toString('utf8');

      return JSON.parse(plaintext) as Record<string, string>;
    } finally {
      dek.fill(0);
    }
  }

  private toSafeView(row: any): SafeCredentialView {
    return {
      id: row.id,
      tenantId: row.tenantId,
      provider: row.provider,
      label: row.label,
      maskedHint: row.maskedHint,
      keyVersion: row.keyVersion,
      isActive: row.isActive,
      lastValidatedAt: row.lastValidatedAt ?? null,
      lastRotatedAt: row.lastRotatedAt ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async listCredentials(tenantId: string, provider?: string): Promise<SafeCredentialView[]> {
    const rows = await prisma.providerCredential.findMany({
      where: {
        tenantId,
        ...(provider ? { provider } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.toSafeView(r));
  }

  async createCredential(
    tenantId: string,
    input: CreateCredentialInput,
    actorId: string | null = null
  ): Promise<SafeCredentialView> {
    const existing = await prisma.providerCredential.findFirst({
      where: { tenantId, provider: input.provider, label: input.label },
    });
    if (existing) {
      throw new ConflictError(
        `Credential with provider "${input.provider}" and label "${input.label}" already exists`
      );
    }

    const encrypted = this.envelopeEncrypt(input.secret);

    const created = await prisma.providerCredential.create({
      data: {
        tenantId,
        provider: input.provider,
        label: input.label,
        ...encrypted,
        isActive: true,
        createdBy: actorId,
      },
    });

    await prisma.auditLog
      ?.create?.({
        data: {
          tenantId,
          userId: actorId,
          action: 'VAULT_CREDENTIAL_CREATED',
          resource: 'PROVIDER_CREDENTIAL',
          resourceId: created.id,
          details: JSON.stringify({
            provider: input.provider,
            label: input.label,
            keyVersion: encrypted.keyVersion,
            maskedHint: encrypted.maskedHint,
          }),
        },
      })
      .catch(() => {});

    return this.toSafeView(created);
  }

  async updateCredential(
    tenantId: string,
    id: string,
    input: UpdateCredentialInput,
    actorId: string | null = null
  ): Promise<SafeCredentialView> {
    const existing = await prisma.providerCredential.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundError(`Credential ${id} not found`);
    }

    const encryptedPatch = input.secret ? this.envelopeEncrypt(input.secret) : {};

    const updated = await prisma.providerCredential.update({
      where: { id },
      data: {
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...encryptedPatch,
      },
    });

    await prisma.auditLog
      ?.create?.({
        data: {
          tenantId,
          userId: actorId,
          action: 'VAULT_CREDENTIAL_UPDATED',
          resource: 'PROVIDER_CREDENTIAL',
          resourceId: id,
          details: JSON.stringify({
            provider: updated.provider,
            label: updated.label,
            secretUpdated: Boolean(input.secret),
          }),
        },
      })
      .catch(() => {});

    return this.toSafeView(updated);
  }

  async rotateCredential(
    tenantId: string,
    id: string,
    input: RotateCredentialInput,
    actorId: string | null = null
  ): Promise<SafeCredentialView> {
    const existing = await prisma.providerCredential.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundError(`Credential ${id} not found`);
    }

    const encrypted = this.envelopeEncrypt(input.secret);
    const nextVersion = Math.max(existing.keyVersion + 1, encrypted.keyVersion);

    const rotated = await prisma.providerCredential.update({
      where: { id },
      data: {
        ...encrypted,
        keyVersion: nextVersion,
        isActive: true,
        lastRotatedAt: new Date(),
      },
    });

    await prisma.auditLog
      ?.create?.({
        data: {
          tenantId,
          userId: actorId,
          action: 'VAULT_CREDENTIAL_ROTATED',
          resource: 'PROVIDER_CREDENTIAL',
          resourceId: id,
          details: JSON.stringify({
            provider: rotated.provider,
            keyVersion: rotated.keyVersion,
            maskedHint: rotated.maskedHint,
          }),
        },
      })
      .catch(() => {});

    return this.toSafeView(rotated);
  }

  async validateCredential(tenantId: string, id: string) {
    const existing = await prisma.providerCredential.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundError(`Credential ${id} not found`);
    }
    if (!existing.isActive) {
      return { valid: false, reason: 'Credential is disabled', maskedHint: existing.maskedHint };
    }

    try {
      const secret = this.envelopeDecrypt(existing);
      const hasValues = Object.values(secret).some((v) => typeof v === 'string' && v.trim().length > 0);
      if (!hasValues) {
        return { valid: false, reason: 'Decrypted secret payload is empty', maskedHint: existing.maskedHint };
      }

      await prisma.providerCredential.update({
        where: { id },
        data: { lastValidatedAt: new Date() },
      });

      return {
        valid: true,
        provider: existing.provider,
        keyVersion: existing.keyVersion,
        maskedHint: existing.maskedHint,
        lastValidatedAt: new Date().toISOString(),
      };
    } catch {
      return {
        valid: false,
        reason: 'Decryption failed (key mismatch or corrupted ciphertext)',
        maskedHint: existing.maskedHint,
      };
    }
  }

  async disableCredential(
    tenantId: string,
    id: string,
    actorId: string | null = null
  ): Promise<SafeCredentialView> {
    const existing = await prisma.providerCredential.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundError(`Credential ${id} not found`);
    }

    const updated = await prisma.providerCredential.update({
      where: { id },
      data: { isActive: false },
    });

    await prisma.auditLog
      ?.create?.({
        data: {
          tenantId,
          userId: actorId,
          action: 'VAULT_CREDENTIAL_DISABLED',
          resource: 'PROVIDER_CREDENTIAL',
          resourceId: id,
          details: JSON.stringify({ provider: updated.provider, label: updated.label }),
        },
      })
      .catch(() => {});

    return this.toSafeView(updated);
  }

  async deleteCredential(
    tenantId: string,
    id: string,
    actorId: string | null = null
  ): Promise<{ deleted: true; id: string }> {
    const existing = await prisma.providerCredential.findFirst({
      where: { id, tenantId },
    });
    if (!existing) {
      throw new NotFoundError(`Credential ${id} not found`);
    }

    await prisma.providerCredential.delete({ where: { id } });

    await prisma.auditLog
      ?.create?.({
        data: {
          tenantId,
          userId: actorId,
          action: 'VAULT_CREDENTIAL_DELETED',
          resource: 'PROVIDER_CREDENTIAL',
          resourceId: id,
          details: JSON.stringify({ provider: existing.provider, label: existing.label }),
        },
      })
      .catch(() => {});

    return { deleted: true, id };
  }

  /**
   * Internal server-only helper to decrypt the active credential for a provider.
   * NEVER expose the return value of this method in any HTTP API response.
   */
  async getDecryptedSecretForProvider(
    tenantId: string,
    provider: string
  ): Promise<Record<string, string> | null> {
    const record = await prisma.providerCredential.findFirst({
      where: { tenantId, provider, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });
    if (!record) return null;
    return this.envelopeDecrypt(record);
  }
}

export const vaultService = new VaultService();
