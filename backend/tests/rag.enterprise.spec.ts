import { describe, it, expect } from 'vitest';
import { ProseChunker } from '../src/modules/knowledge/chunking/prose.chunker';

describe('Enterprise RAG Upgrades - Contextual Chunking', () => {
  it('prepends document or heading context to prose chunks', () => {
    const chunker = new ProseChunker('PDF');
    const chunks = chunker.chunk(
      'Delivery takes 45 minutes in Sector 62.',
      { targetTokens: 200, overlapTokens: 20 },
      'Annpurna_Guide.pdf'
    );

    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].content).toContain('Doc: Annpurna_Guide.pdf');
  });
});
