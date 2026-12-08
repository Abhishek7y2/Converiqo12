import crypto from 'crypto';
import { QdrantClient } from '@qdrant/js-client-rest';
import { env } from '../../config/env';
import { getEmbeddingAdapter } from '../knowledge/embeddings';

const CHAT_MEMORY_COLLECTION = 'chat_memory';
const VECTOR_DIMENSION = 768;

export class ChatMemoryService {
  private client: QdrantClient | null = null;
  private readyPromise: Promise<void> | null = null;

  private isEnabled(): boolean {
    return Boolean(
      !process.env.VITEST &&
        env.NODE_ENV !== 'test' &&
        env.VECTOR_STORE === 'qdrant' &&
        env.QDRANT_URL &&
        env.QDRANT_API_KEY
    );
  }

  private getClient(): QdrantClient | null {
    if (!this.isEnabled()) return null;
    if (!this.client) {
      this.client = new QdrantClient({
        url: env.QDRANT_URL!,
        apiKey: env.QDRANT_API_KEY!,
      });
    }
    return this.client;
  }

  private async ensureCollection(): Promise<QdrantClient | null> {
    const client = this.getClient();
    if (!client) return null;

    if (!this.readyPromise) {
      this.readyPromise = (async () => {
        const cols = await client.getCollections();
        const exists = cols.collections.some((c) => c.name === CHAT_MEMORY_COLLECTION);
        if (!exists) {
          await client.createCollection(CHAT_MEMORY_COLLECTION, {
            vectors: { size: VECTOR_DIMENSION, distance: 'Cosine' },
          });
        }
        for (const fieldName of ['tenantId', 'callerKey', 'agentName']) {
          await client
            .createPayloadIndex(CHAT_MEMORY_COLLECTION, {
              field_name: fieldName,
              field_schema: 'keyword',
              wait: false,
            })
            .catch(() => {});
        }
      })().catch((err) => {
        this.readyPromise = null;
        throw err;
      });
    }

    await this.readyPromise;
    return client;
  }

  public async recallRelevantMemory(params: {
    tenantId: string;
    callerKey: string;
    query: string;
    limit?: number;
  }): Promise<string[]> {
    try {
      const client = await this.ensureCollection();
      if (!client || !params.callerKey) return [];

      const embedder = getEmbeddingAdapter();
      if (embedder.getDimension() !== VECTOR_DIMENSION) return [];

      const queryVector = await embedder.generateEmbedding(params.query, { inputType: 'query' });
      if (queryVector.length !== VECTOR_DIMENSION) return [];

      const res = await client.query(CHAT_MEMORY_COLLECTION, {
        query: queryVector,
        limit: params.limit ?? 2,
        score_threshold: 0.48,
        with_payload: true,
        with_vector: false,
        filter: {
          must: [
            { key: 'tenantId', match: { value: params.tenantId } },
            { key: 'callerKey', match: { value: params.callerKey } },
          ],
        },
      });

      const hits = res.points || [];
      return hits
        .map((h) => String((h.payload as any)?.summary || ''))
        .filter((s: string) => s.length > 0);
    } catch {
      return [];
    }
  }

  public async recordTurnAsync(params: {
    tenantId: string;
    callerKey: string;
    agentName?: string;
    userMessage: string;
    assistantReply: string;
  }): Promise<void> {
    try {
      const trimmedUser = params.userMessage.trim();
      const trimmedReply = params.assistantReply.trim();
      if (trimmedUser.length < 10 || !trimmedReply || !params.callerKey) return;

      const client = await this.ensureCollection();
      if (!client) return;

      const embedder = getEmbeddingAdapter();
      if (embedder.getDimension() !== VECTOR_DIMENSION) return;

      const summary = `Caller: ${trimmedUser.slice(0, 280)} | Agent: ${trimmedReply.slice(0, 280)}`;
      const vector = await embedder.generateEmbedding(summary, { inputType: 'document' });
      if (vector.length !== VECTOR_DIMENSION) return;

      await client.upsert(CHAT_MEMORY_COLLECTION, {
        wait: false,
        points: [
          {
            id: crypto.randomUUID(),
            vector,
            payload: {
              tenantId: params.tenantId,
              callerKey: params.callerKey,
              agentName: params.agentName || 'default',
              summary,
              createdAt: new Date().toISOString(),
            },
          },
        ],
      });
    } catch {
      // Non-blocking background memory indexing; never throw
    }
  }
}

export const chatMemoryService = new ChatMemoryService();
