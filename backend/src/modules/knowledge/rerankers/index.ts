import { RerankerAdapter } from './reranker.types';
import { MockRerankerAdapter } from './mock.reranker.adapter';
import { CohereRerankerAdapter } from './cohere.reranker.adapter';

export * from './reranker.types';
export * from './mock.reranker.adapter';
export * from './cohere.reranker.adapter';

export function createRerankerAdapter(): RerankerAdapter {
  const provider = (process.env.RERANKER_PROVIDER || 'mock').toLowerCase();

  if (process.env.NODE_ENV === 'test' || provider === 'mock') {
    return new MockRerankerAdapter();
  }

  if (provider === 'cohere') {
    return new CohereRerankerAdapter();
  }

  return new MockRerankerAdapter();
}

export const defaultRerankerAdapter = createRerankerAdapter();
