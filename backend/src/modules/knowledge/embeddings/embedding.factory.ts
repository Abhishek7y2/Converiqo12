import { env } from '../../../config/env';
import { EmbeddingAdapter } from './embedding.types';
import { MockEmbeddingAdapter } from './mock.embedding.adapter';
import { GeminiEmbeddingAdapter } from './gemini.embedding.adapter';
import { OpenAIEmbeddingAdapter } from './openai.embedding.adapter';
import { CohereEmbeddingAdapter } from './cohere.embedding.adapter';

export interface EmbeddingFactoryOptions {
  provider?: 'openai' | 'gemini' | 'cohere' | 'voyage' | 'mock';
  model?: string;
  dimension?: number;
  apiKey?: string;
}

/**
 * Factory for creating frontier LangChain-compatible embedding adapters.
 *
 * Supported Models:
 * 1. 'openai': OpenAI 'text-embedding-3-large' (Flagship LangChain standard with Matryoshka dimension reduction)
 * 2. 'gemini': Google Gemini 'text-embedding-004' (Native Google/Neon fast embeddings)
 * 3. 'cohere': Cohere 'embed-multilingual-v3.0' (Asymmetric multilingual retrieval)
 * 4. 'mock': Deterministic mock adapter for testing and isolated offline environments
 */
export function createEmbeddingAdapter(options?: EmbeddingFactoryOptions): EmbeddingAdapter {
  const provider = options?.provider ?? env.EMBEDDING_PROVIDER;
  const dimension = options?.dimension ?? env.EMBEDDING_DIMENSION ?? 768;

  switch (provider) {
    case 'openai':
      return new OpenAIEmbeddingAdapter({
        apiKey: options?.apiKey ?? env.OPENAI_API_KEY,
        model: options?.model ?? env.OPENAI_EMBEDDING_MODEL ?? 'text-embedding-3-large',
        dimension,
      });

    case 'gemini':
      return new GeminiEmbeddingAdapter({
        apiKey: options?.apiKey ?? env.GEMINI_API_KEY,
        model: options?.model ?? 'gemini-embedding-001',
        dimension,
      });

    case 'cohere':
      return new CohereEmbeddingAdapter({
        apiKey: options?.apiKey ?? env.COHERE_API_KEY,
        model: options?.model ?? 'embed-multilingual-v3.0',
        dimension,
      });

    case 'mock':
    default:
      return new MockEmbeddingAdapter(dimension);
  }
}
