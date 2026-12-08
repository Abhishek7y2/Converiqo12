import apiClient from "@/services/api/api-client";

export interface MaskedVaultCredential {
  id: string;
  tenantId: string;
  provider: string;
  label: string;
  maskedHint: string;
  keyVersion: number;
  isActive: boolean;
  lastValidatedAt: string | null;
  lastRotatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WhatsAppAiConfig {
  aiEnabled: boolean;
  vaultConfigured: boolean;
}

export const vaultService = {
  async listCredentials(provider?: string): Promise<MaskedVaultCredential[]> {
    const res = await apiClient.get<{ success: boolean; data: MaskedVaultCredential[] }>(
      "/api/v1/vault/credentials",
      { params: provider ? { provider } : undefined }
    );
    return res.data?.data || [];
  },

  async createCredential(payload: {
    provider: string;
    label: string;
    secret: Record<string, string>;
  }): Promise<MaskedVaultCredential> {
    const res = await apiClient.post<{ success: boolean; data: MaskedVaultCredential }>(
      "/api/v1/vault/credentials",
      payload
    );
    return res.data.data;
  },

  async rotateCredential(
    id: string,
    secret: Record<string, string>
  ): Promise<MaskedVaultCredential> {
    const res = await apiClient.post<{ success: boolean; data: MaskedVaultCredential }>(
      `/api/v1/vault/credentials/${id}/rotate`,
      { secret }
    );
    return res.data.data;
  },

  async validateCredential(id: string): Promise<{
    valid: boolean;
    reason?: string;
    maskedHint?: string;
  }> {
    const res = await apiClient.post<{
      success: boolean;
      data: { valid: boolean; reason?: string; maskedHint?: string };
    }>(`/api/v1/vault/credentials/${id}/validate`);
    return res.data.data;
  },

  async disableCredential(id: string): Promise<MaskedVaultCredential> {
    const res = await apiClient.post<{ success: boolean; data: MaskedVaultCredential }>(
      `/api/v1/vault/credentials/${id}/disable`
    );
    return res.data.data;
  },

  async deleteCredential(id: string): Promise<{ deleted: boolean; id: string }> {
    const res = await apiClient.delete<{ success: boolean; data: { deleted: boolean; id: string } }>(
      `/api/v1/vault/credentials/${id}`
    );
    return res.data.data;
  },

  async getWhatsAppAiConfig(): Promise<WhatsAppAiConfig> {
    const res = await apiClient.get<{ success: boolean; data: WhatsAppAiConfig }>(
      "/api/v1/whatsapp/ai-config"
    );
    return res.data.data;
  },

  async updateWhatsAppAiConfig(aiEnabled: boolean): Promise<{ aiEnabled: boolean }> {
    const res = await apiClient.patch<{ success: boolean; data: { aiEnabled: boolean } }>(
      "/api/v1/whatsapp/ai-config",
      { aiEnabled }
    );
    return res.data.data;
  },
};

export default vaultService;
