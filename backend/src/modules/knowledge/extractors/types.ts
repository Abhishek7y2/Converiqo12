export interface DocumentSection {
  pageNumber?: number;
  heading?: string;
  content: string;
  tables?: Array<{ headers: string[]; rows: string[][] }>;
}

export interface ExtractedDocumentResult {
  text: string;
  wordCount: number;
  pageCount: number;
  sections: DocumentSection[];
  metadata: Record<string, any>;
}

export interface DocumentExtractor {
  extract(buffer: Buffer, fileName: string): Promise<ExtractedDocumentResult>;
}
