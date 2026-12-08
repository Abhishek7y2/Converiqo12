import { describe, it, expect } from 'vitest';
import {
  MockEmbeddingAdapter,
  OpenAIEmbeddingAdapter,
  CohereEmbeddingAdapter,
  GeminiEmbeddingAdapter,
  createEmbeddingAdapter,
} from '../src/modules/knowledge/embeddings';

describe('LangChain-Compatible Frontier Embedding Adapters', () => {
  describe('MockEmbeddingAdapter', () => {
    it('generates deterministic unit vectors with specified dimension', async () => {
      const adapter = new MockEmbeddingAdapter(768);
      expect(adapter.getDimension()).toBe(768);
      expect(adapter.getProviderName()).toBe('mock');

      const vec1 = await adapter.generateEmbedding('enterprise cloud subscription 99.9% uptime SLA');
      const vec2 = await adapter.generateEmbedding('enterprise cloud subscription 99.9% uptime SLA');
      const diffVec = await adapter.generateEmbedding('completely different text about billing invoice');

      expect(vec1.length).toBe(768);
      expect(vec2.length).toBe(768);
      expect(vec1).toEqual(vec2); // Deterministic
      expect(vec1).not.toEqual(diffVec);

      // Verify unit vector normalization ||v|| ~ 1.0
      const norm = Math.sqrt(vec1.reduce((sum, val) => sum + val * val, 0));
      expect(norm).toBeCloseTo(1.0, 4);
    });

    it('generates batch embeddings maintaining order and dimensions', async () => {
      const adapter = new MockEmbeddingAdapter(768);
      const batch = ['first document', 'second document', 'third document'];
      const results = await adapter.generateBatchEmbeddings(batch);

      expect(results.length).toBe(3);
      results.forEach((vec) => {
        expect(vec.length).toBe(768);
        const norm = Math.sqrt(vec.reduce((sum, val) => sum + val * val, 0));
        expect(norm).toBeCloseTo(1.0, 4);
      });
    });
  });

  describe('OpenAIEmbeddingAdapter (LangChain text-embedding-3-large)', () => {
    it('configures default text-embedding-3-large with Matryoshka dimension', () => {
      const adapter = new OpenAIEmbeddingAdapter({
        apiKey: 'test-key-mock',
        dimension: 768,
      });

      expect(adapter.getProviderName()).toBe('openai');
      expect(adapter.getModelName()).toBe('text-embedding-3-large');
      expect(adapter.getDimension()).toBe(768);
    });

    it('fails safely with clear error if API key is missing', async () => {
      const adapter = new OpenAIEmbeddingAdapter({
        apiKey: '',
      });

      await expect(adapter.generateEmbedding('sample text')).rejects.toThrow(
        'OPENAI_API_KEY is not configured on the server'
      );
    });
  });

  describe('CohereEmbeddingAdapter (LangChain embed-multilingual-v3.0)', () => {
    it('configures default embed-multilingual-v3.0 with dimension', () => {
      const adapter = new CohereEmbeddingAdapter({
        apiKey: 'test-key-mock',
        dimension: 768,
      });

      expect(adapter.getProviderName()).toBe('cohere');
      expect(adapter.getModelName()).toBe('embed-multilingual-v3.0');
      expect(adapter.getDimension()).toBe(768);
    });

    it('fails safely with clear error if API key is missing', async () => {
      const adapter = new CohereEmbeddingAdapter({
        apiKey: '',
      });

      await expect(adapter.generateEmbedding('sample text')).rejects.toThrow(
        'COHERE_API_KEY is not configured on the server'
      );
    });
  });

  describe('EmbeddingFactory', () => {
    it('instantiates the requested frontier embedding provider', () => {
      const mockAdapter = createEmbeddingAdapter({ provider: 'mock', dimension: 768 });
      expect(mockAdapter.getProviderName()).toBe('mock');

      const openaiAdapter = createEmbeddingAdapter({
        provider: 'openai',
        apiKey: 'test-openai-key',
        dimension: 768,
      });
      expect(openaiAdapter.getProviderName()).toBe('openai');
      expect(openaiAdapter.getModelName()).toBe('text-embedding-3-large');

      const cohereAdapter = createEmbeddingAdapter({
        provider: 'cohere',
        apiKey: 'test-cohere-key',
        dimension: 768,
      });
      expect(cohereAdapter.getProviderName()).toBe('cohere');
      expect(cohereAdapter.getModelName()).toBe('embed-multilingual-v3.0');
    });
  });
});
