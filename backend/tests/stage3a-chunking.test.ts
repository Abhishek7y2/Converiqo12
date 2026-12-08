import { describe, it, expect, vi } from 'vitest';
import { DocumentFormat } from '@prisma/client';
import { countTokens } from '../src/modules/knowledge/chunking/tokenizer';
import { ProseChunker } from '../src/modules/knowledge/chunking/prose.chunker';
import { estimateTokens } from '../src/modules/knowledge/retrieval/context.assembly';

vi.mock('mammoth', () => ({
  default: {
    extractRawText: vi.fn(async () => ({
      value: 'Intro paragraph.\n\nPlan\nPrice\nPro\n$49\n\nOutro paragraph.',
      messages: [],
    })),
    convertToHtml: vi.fn(async () => ({
      value:
        '<p>Intro paragraph.</p><table><tr><th>Plan</th><th>Price</th></tr><tr><td>Pro</td><td>$49</td></tr></table><p>Outro paragraph.</p>',
      messages: [],
    })),
  },
}));

describe('Stage 3A: Tokenizer, Ancestor Headings, Rerank Alignment & DOCX Dedup', () => {
  it('1. countTokens uses js-tiktoken BPE counting and estimateTokens delegates to it', () => {
    const english = 'Converiqo Enterprise supports multi-tenant hybrid RAG.';
    const hindi = 'आपकी रिफंड पॉलिसी क्या है?';

    const enTokens = countTokens(english);
    const hiTokens = countTokens(hindi);

    expect(enTokens).toBeGreaterThan(0);
    expect(estimateTokens(english)).toBe(enTokens);
    // Hindi UTF-8 chars consume significantly more BPE tokens than chars/4
    expect(hiTokens).toBeGreaterThan(Math.ceil(hindi.length / 4));
  });

  it('2. ProseChunker preserves ancestor heading hierarchy (H1 > H2 > H3)', () => {
    const md = [
      '# Enterprise Guide',
      'Overview of the enterprise platform and its capabilities across tenants.',
      '## Billing',
      'Billing is handled monthly via automated invoicing and webhooks.',
      '### Refund Policy',
      'Refunds are processed within 7 business days upon written approval.',
    ].join('\n');

    const chunker = new ProseChunker(DocumentFormat.MARKDOWN);
    const chunks = chunker.chunk(md, null, 'guide.md');

    expect(chunks.length).toBe(3);
    expect(chunks[0].heading).toBe('Enterprise Guide');
    expect(chunks[1].heading).toBe('Enterprise Guide > Billing');
    expect(chunks[2].heading).toBe('Enterprise Guide > Billing > Refund Policy');
    expect(chunks[2].content).toContain('[Heading: Enterprise Guide > Billing > Refund Policy]');
    expect(chunks[2].tokenCount).toBe(countTokens(chunks[2].content));
  });

  it('3. DocxExtractor strips HTML tables from prose so table content is not duplicated', async () => {
    const { DocxExtractor } = await import('../src/modules/knowledge/extractors/docx.extractor');
    const extractor = new DocxExtractor();
    const fakeDocx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const res = await extractor.extract(fakeDocx, 'pricing.docx');

    expect(res.metadata.extractedTableCount).toBe(1);
    expect(res.text).toContain('| Plan | Price |');
    expect(res.text).toContain('| Pro | $49 |');
    // '$49' should appear exactly once (in the Markdown table), not twice
    const occurrences = res.text.match(/\$49/g) || [];
    expect(occurrences).toHaveLength(1);
  });
});
