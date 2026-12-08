import { FaqStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { faqService } from './faq.service';
import { normalizeFaqText } from './faq.normalizer';

export const FaqCandidateSchema = z.object({
  question: z.string().min(3).max(500),
  answer: z.string().min(3).max(2000),
  category: z.string().min(1).max(100).default('General'),
  language: z.string().default('en'),
  variants: z.array(z.string()).default([]),
  sourceChunkIds: z.array(z.string()).default([]),
});

export const FaqExtractionResponseSchema = z.object({
  faqs: z.array(FaqCandidateSchema).max(25),
});

export type FaqCandidate = z.infer<typeof FaqCandidateSchema>;

export interface ExtractionResult {
  documentId: string;
  tenantId: string;
  createdCount: number;
  skippedDuplicateCount: number;
  durationMs: number;
  error?: string;
}

/**
 * Grounded KB-to-FAQ Extractor.
 * Runs asynchronously after document indexing; failures never block document indexing.
 */
export class FaqExtractorService {
  /**
   * Validates LLM/extractor JSON output with Zod, deduplicates against existing FAQs
   * for the same (tenantId, documentId), and persists candidates as DRAFT.
   */
  public async saveValidatedCandidates(
    tenantId: string,
    documentId: string,
    rawOutput: unknown
  ): Promise<ExtractionResult> {
    const t0 = performance.now();
    const rawArr = Array.isArray((rawOutput as any)?.faqs) ? (rawOutput as any).faqs : null;
    if (!rawArr) {
      return {
        documentId,
        tenantId,
        createdCount: 0,
        skippedDuplicateCount: 0,
        durationMs: Number((performance.now() - t0).toFixed(2)),
        error: 'Extractor output did not contain a faqs array.',
      };
    }

    const validItems: FaqCandidate[] = [];
    for (const rawItem of rawArr.slice(0, 30)) {
      const itemParsed = FaqCandidateSchema.safeParse(rawItem);
      if (itemParsed.success) {
        validItems.push(itemParsed.data);
      }
    }

    if (validItems.length === 0) {
      return {
        documentId,
        tenantId,
        createdCount: 0,
        skippedDuplicateCount: 0,
        durationMs: Number((performance.now() - t0).toFixed(2)),
        error: rawArr.length > 0 ? 'All extracted FAQ candidates failed validation.' : undefined,
      };
    }

    const existing = await prisma.faq.findMany({
      where: { tenantId, documentId },
      select: { normalizedQuestion: true },
    });
    const existingSet = new Set(existing.map((e) => e.normalizedQuestion));

    let createdCount = 0;
    let skippedDuplicateCount = 0;

    for (const item of validItems) {
      const norm = normalizeFaqText(item.question);
      if (!norm || existingSet.has(norm)) {
        skippedDuplicateCount++;
        continue;
      }
      existingSet.add(norm);

      await faqService.createFaq({
        tenantId,
        documentId,
        question: item.question,
        answer: item.answer,
        category: item.category,
        language: item.language,
        variants: item.variants,
        status: FaqStatus.DRAFT,
      });
      createdCount++;
    }

    return {
      documentId,
      tenantId,
      createdCount,
      skippedDuplicateCount,
      durationMs: Number((performance.now() - t0).toFixed(2)),
    };
  }

  /**
   * Extracts grounded DRAFT FAQs from a document's indexed chunks.
   * Non-fatal: catches all errors so document indexing is never blocked.
   */
  public async extractFromDocument(
    tenantId: string,
    documentId: string,
    llmGenerateFn?: (prompt: string) => Promise<unknown>
  ): Promise<ExtractionResult> {
    const t0 = performance.now();
    try {
      const chunks = await prisma.knowledgeChunk.findMany({
        where: { tenantId, documentId },
        orderBy: { chunkIndex: 'asc' },
        take: 15,
        select: { id: true, content: true, heading: true, pageNumber: true },
      });

      if (!chunks.length) {
        return {
          documentId,
          tenantId,
          createdCount: 0,
          skippedDuplicateCount: 0,
          durationMs: Number((performance.now() - t0).toFixed(2)),
        };
      }

      const activeLlmFn = llmGenerateFn ?? this.defaultLlmGenerate.bind(this);

      const contextText = chunks
        .map(
          (c) =>
            `[Chunk:${c.id}${c.pageNumber ? ` Page:${c.pageNumber}` : ''}${c.heading ? ` Heading:${c.heading}` : ''}]\n${c.content}`
        )
        .join('\n\n');

      const prompt = `Extract up to 15 grounded customer FAQs strictly from the provided document chunks. Include English, Hindi, or Hinglish variants where helpful. Return ONLY valid JSON matching { "faqs": [{ "question": "...", "answer": "...", "category": "...", "language": "en"|"hi"|"hinglish", "variants": [], "sourceChunkIds": [] }] }.\n\n${contextText}`;

      const rawOutput = await activeLlmFn(prompt);
      return await this.saveValidatedCandidates(tenantId, documentId, rawOutput);
    } catch (err: any) {
      return {
        documentId,
        tenantId,
        createdCount: 0,
        skippedDuplicateCount: 0,
        durationMs: Number((performance.now() - t0).toFixed(2)),
        error: err?.message || 'FAQ extraction failed',
      };
    }
  }

  private async defaultLlmGenerate(prompt: string): Promise<unknown> {
    if (env.GROQ_API_KEY) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.GROQ_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            temperature: 0.1,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'You extract strictly grounded customer FAQs from document chunks. Never invent facts. Output JSON only.',
              },
              { role: 'user', content: prompt },
            ],
          }),
        });
        if (res.ok) {
          const data: any = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (text) return JSON.parse(text);
        }
      } catch (err) {
        console.warn('[FaqExtractor] Groq extraction failed, falling back:', (err as Error)?.message || err);
      }
    }

    if (env.GEMINI_API_KEY) {
      for (const model of ['gemini-flash-latest', 'gemini-flash-lite-latest']) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: 'application/json',
                },
              }),
            }
          );
          if (res.ok) {
            const data: any = await res.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) return JSON.parse(text);
          }
        } catch (err) {
          console.warn(`[FaqExtractor] Gemini (${model}) extraction failed, falling back:`, (err as Error)?.message || err);
        }
      }
    }

    if (env.SARVAM_API_KEY) {
      try {
        const res = await fetch('https://api.sarvam.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': env.SARVAM_API_KEY,
          },
          body: JSON.stringify({
            model: 'sarvam-105b',
            temperature: 0.1,
            messages: [
              {
                role: 'system',
                content:
                  'Extract grounded customer FAQs from the provided text. Return ONLY valid JSON matching { "faqs": [{ "question": "...", "answer": "...", "category": "...", "language": "en"|"hi"|"hinglish", "variants": [], "sourceChunkIds": [] }] }.',
              },
              { role: 'user', content: prompt },
            ],
          }),
        });
        if (res.ok) {
          const data: any = await res.json();
          const raw = data?.choices?.[0]?.message?.content || '';
          const jsonMatch = raw.match(/\{[\s\S]*\}/);
          if (jsonMatch) return JSON.parse(jsonMatch[0]);
        }
      } catch (err) {
        console.warn('[FaqExtractor] Sarvam extraction failed:', (err as Error)?.message || err);
      }
    }

    return { faqs: [] };
  }
}

export const faqExtractor = new FaqExtractorService();
