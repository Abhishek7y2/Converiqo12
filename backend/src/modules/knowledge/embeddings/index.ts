import { EmbeddingAdapter } from './embedding.types';
import { createEmbeddingAdapter } from './embedding.factory';

export * from './embedding.types';
export * from './mock.embedding.adapter';
export * from './gemini.embedding.adapter';
export * from './openai.embedding.adapter';
export * from './cohere.embedding.adapter';
export * from './embedding.factory';

export function getEmbeddingAdapter(): EmbeddingAdapter {
  return createEmbeddingAdapter();
}
