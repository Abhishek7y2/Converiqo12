import apiClient from '@/services/api/api-client';

export interface BackendKnowledgeDocument {
  id: string;
  tenantId: string;
  fileName: string;
  fileFormat: string;
  fileSizeBytes: number;
  checksumSha256?: string;
  storageKey?: string;
  status: 'UPLOADED' | 'PROCESSING' | 'EXTRACTED' | 'INDEXING' | 'INDEXED' | 'FAILED' | string;
  stage?: string | null;
  errorMessage?: string | null;
  wordCount?: number | null;
  pageCount?: number | null;
  category?: string | null;
  createdById?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BackendWebSource {
  id: string;
  tenantId: string;
  name?: string | null;
  url: string;
  status: string;
  pagesCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ListDocumentsResponse {
  data: BackendKnowledgeDocument[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface BackendKnowledgeChunk {
  id: string;
  tenantId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  tokenCount: number;
  charCount: number;
  heading?: string | null;
  pageNumber?: number | null;
  metadata?: Record<string, any> | null;
  createdAt: string;
}

export interface ListChunksResponse {
  data: BackendKnowledgeChunk[];
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  };
}

export const knowledgeDocumentsApi = {
  async listDocuments(params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    format?: string;
    status?: string;
    category?: string;
  }): Promise<ListDocumentsResponse> {
    const res = await apiClient.get<ListDocumentsResponse>('/api/v1/knowledge/documents', {
      params: { page: 1, pageSize: 100, ...params },
    });
    return res.data;
  },

  async uploadDocument(
    file: File,
    category = 'General Knowledge'
  ): Promise<{ success: boolean; message: string; data: BackendKnowledgeDocument }> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);

    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: BackendKnowledgeDocument;
    }>('/api/v1/knowledge/documents', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },

  async indexDocument(
    documentId: string
  ): Promise<{ success: boolean; message: string; data: BackendKnowledgeDocument }> {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: BackendKnowledgeDocument;
    }>(`/api/v1/knowledge/documents/${documentId}/index`, {});
    return res.data;
  },

  async retryDocument(
    documentId: string
  ): Promise<{ success: boolean; message: string; data: BackendKnowledgeDocument }> {
    const res = await apiClient.post<{
      success: boolean;
      message: string;
      data: BackendKnowledgeDocument;
    }>(`/api/v1/knowledge/documents/${documentId}/retry`, {});
    return res.data;
  },

  async deleteDocument(documentId: string): Promise<{ success: boolean; message?: string }> {
    const res = await apiClient.delete<{ success: boolean; message?: string }>(
      `/api/v1/knowledge/documents/${documentId}`
    );
    return res.data;
  },

  async listWebSources(): Promise<{ success: boolean; data: BackendWebSource[] }> {
    const res = await apiClient.get<{ success: boolean; data: BackendWebSource[] }>(
      '/api/v1/knowledge/sources'
    );
    return res.data;
  },

  async crawlUrl(
    url: string,
    name?: string
  ): Promise<{ success: boolean; message: string; data: any }> {
    const res = await apiClient.post<{ success: boolean; message: string; data: any }>(
      '/api/v1/knowledge/crawl-url',
      { url, name: name || url }
    );
    return res.data;
  },

  async deleteWebSource(id: string): Promise<{ success: boolean; message?: string }> {
    const res = await apiClient.delete<{ success: boolean; message?: string }>(
      `/api/v1/knowledge/sources/${id}`
    );
    return res.data;
  },

  async listChunks(
    documentId: string,
    params?: { page?: number; pageSize?: number }
  ): Promise<ListChunksResponse> {
    const res = await apiClient.get<ListChunksResponse>(
      `/api/v1/knowledge/${documentId}/chunks`,
      { params: { page: 1, pageSize: 20, ...params } }
    );
    return res.data;
  },
};
