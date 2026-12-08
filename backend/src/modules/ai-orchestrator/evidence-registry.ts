import crypto from 'crypto';
import { EvidenceCitation } from './orchestrator.types';

export interface EvidenceCandidateInput {
  chunkId: string;
  documentId: string;
  fileName: string;
  heading: string | null;
  pageNumber: number | null;
  content: string;
}

/**
 * Run-scoped EvidenceRegistry (inspired by RAGFlow EvidenceRegistry).
 * Assigns deterministic 0-based [ID:n] handles, deduplicates identical snippets,
 * and formats untrusted data inside explicit <evidence> XML delimiters.
 */
export class EvidenceRegistry {
  private readonly seenHashes = new Set<string>();
  private readonly citations: EvidenceCitation[] = [];

  public register(candidate: EvidenceCandidateInput): EvidenceCitation | null {
    const cleanText = candidate.content
      .replace(/<\/?(?:evidence_set|evidence|live_business_data|past_conversation_memory|caller_speech)\b[^>]*>/gi, '')
      .replace(/===\s*GROUNDING\s*&\s*SECURITY\s*RULES\s*===/gi, '')
      .trim();
    if (!cleanText) return null;

    const hash = crypto
      .createHash('sha256')
      .update(`${candidate.chunkId}:${cleanText}`)
      .digest('hex')
      .slice(0, 16);

    if (this.seenHashes.has(hash)) {
      return null;
    }
    this.seenHashes.add(hash);

    const citation: EvidenceCitation = {
      id: this.citations.length,
      chunkId: candidate.chunkId,
      documentId: candidate.documentId,
      fileName: candidate.fileName,
      heading: candidate.heading,
      pageNumber: candidate.pageNumber,
      snippet: cleanText,
    };
    this.citations.push(citation);
    return citation;
  }

  public registerMany(candidates: EvidenceCandidateInput[]): EvidenceCitation[] {
    for (const c of candidates) {
      this.register(c);
    }
    return this.getCitations();
  }

  public getCitations(): EvidenceCitation[] {
    return [...this.citations];
  }

  public formatPromptBlock(): string {
    if (this.citations.length === 0) {
      return '<evidence_set empty="true" />';
    }
    const blocks = this.citations.map((c) => {
      const safeSource = c.fileName.replace(/["<>]/g, "'");
      const safeHeading = c.heading ? c.heading.replace(/["<>]/g, "'") : null;
      const attrs = [
        `id="${c.id}"`,
        `source="${safeSource}"`,
        c.pageNumber ? `page="${c.pageNumber}"` : null,
        safeHeading ? `heading="${safeHeading}"` : null,
        'trusted="false"',
      ]
        .filter(Boolean)
        .join(' ');
      return `<evidence ${attrs}>\n${c.snippet}\n</evidence>`;
    });
    return `<evidence_set>\n${blocks.join('\n')}\n</evidence_set>`;
  }
}
