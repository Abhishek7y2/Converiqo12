export interface EmbeddingOptions {
  inputType?: 'document' | 'query';
}

export interface EmbeddingAdapter {
  getDimension(): number;
  getProviderName(): string;
  getModelName?(): string;
  generateEmbedding(text: string, options?: EmbeddingOptions): Promise<number[]>;
  generateBatchEmbeddings(texts: string[], options?: EmbeddingOptions): Promise<number[][]>;
}
