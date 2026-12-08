/**
 * Global Branding Client API Service
 * Handles fetching, updating, uploading assets, rollback, and test emails.
 */

import { getBackendUrl } from "@/config/urls";

export interface BrandColors {
  primary: string;
  primary_hover: string;
  primary_light: string;
  primary_dark: string;
  sidebar_active: string;
  header_accent: string;
  dark_mode_accent: string;
}

export interface BrandLogos {
  full_logo_light: string;
  full_logo_dark: string;
  icon_mark: string;
  alt_text: string;
}

export interface BrandFavicons {
  favicon_ico: string;
  apple_touch_icon: string;
  icon_192: string;
  icon_512: string;
}

export interface BrandEmailSettings {
  sender_name: string;
  support_email: string;
  support_phone: string;
  header_logo_url: string;
  header_color: string;
  footer_text: string;
  legal_disclaimer: string;
}

export interface BrandAuthContent {
  sign_in_title: string;
  sign_in_subtitle: string;
  tagline: string;
  tagline_description: string;
  powered_by_text: string;
  powered_by_url: string;
}

export interface BrandConfig {
  id?: string;
  tenant_id?: string;
  product_name: string;
  tagline: string;
  company_name: string;
  colors: BrandColors;
  logos: BrandLogos;
  favicons: BrandFavicons;
  email: BrandEmailSettings;
  auth_content: BrandAuthContent;
  version: number;
  status?: string;
  updated_by?: string;
  updated_at?: string;
}

export interface BrandHistoryItem extends BrandConfig {
  _id?: string;
}

export interface BrandAdminResponse {
  active: BrandConfig;
  history: BrandHistoryItem[];
  defaults: BrandConfig;
}

export interface UploadAssetResponse {
  success: boolean;
  storage_backend?: "s3" | "local";
  asset: {
    filename: string;
    public_url: string;
    content_type: string;
    size_bytes: number;
    width: number;
    height: number;
  };
}

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  product_name: "ORBIT",
  tagline: "Conversations Re-imagined.",
  company_name: "ORBIT Intelligence IT Solutions",
  colors: {
    primary: "#465fff",
    primary_hover: "#3641f5",
    primary_light: "#f2f7ff",
    primary_dark: "#161950",
    sidebar_active: "#3366CC",
    header_accent: "#60a5fa",
    dark_mode_accent: "#7aa2e8",
  },
  logos: {
    full_logo_light: "/images/logo/converiqossss-logo.png",
    full_logo_dark: "/images/logo/converiqossss-logo.png",
    icon_mark: "/images/icons/favicon.png",
    alt_text: "ORBIT",
  },
  favicons: {
    favicon_ico: "/images/icons/favicon.png",
    apple_touch_icon: "/images/icons/favicon.png",
    icon_192: "/images/icons/favicon.png",
    icon_512: "/images/icons/favicon.png",
  },
  email: {
    sender_name: "ORBIT",
    support_email: "support@converiqo.ai",
    support_phone: "+1 (555) 123-4567",
    header_logo_url: "/images/logo/converiqossss-logo.png",
    header_color: "#465fff",
    footer_text: "Conversations Re-imagined.",
    legal_disclaimer:
      "Sent via ORBIT.AI. Confidential business communication. © {year} ORBIT Intelligence IT Solutions. All rights reserved.",
  },
  auth_content: {
    sign_in_title: "Welcome back",
    sign_in_subtitle: "Sign in to your ORBIT account",
    tagline: "Conversations Re-imagined.",
    tagline_description:
      "Transform your customer interactions with AI-powered conversations that feel natural, intelligent, and human.",
    powered_by_text: "converiqo.ai",
    powered_by_url: "https://converiqo.ai",
  },
  version: 1,
};

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem("access_token") ||
    localStorage.getItem("jwtToken") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("token") ||
    localStorage.getItem("authToken")
  );
}

function getAuthHeaders(): HeadersInit {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };
  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

class BrandingService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = getBackendUrl();
  }

  /**
   * Fetch public brand configuration (unauthenticated).
   */
  async getPublicBranding(): Promise<BrandConfig> {
    try {
      const res = await fetch(`${this.baseUrl}/api/v1/branding/public`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        return DEFAULT_BRAND_CONFIG;
      }
      return await res.json();
    } catch {
      return DEFAULT_BRAND_CONFIG;
    }
  }

  /**
   * Fetch complete brand config with revision history (admin only).
   */
  async getAdminBranding(): Promise<BrandAdminResponse> {
    const res = await fetch(`${this.baseUrl}/api/v1/branding`, {
      method: "GET",
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Failed to load branding settings: ${res.statusText}`);
    }
    return await res.json();
  }

  /**
   * Publish updated brand configuration.
   */
  async updateBranding(
    payload: Partial<BrandConfig>,
    expectedVersion?: number
  ): Promise<{ success: boolean; branding: BrandConfig; message: string }> {
    const body = {
      ...payload,
      expected_version: expectedVersion,
    };
    const res = await fetch(`${this.baseUrl}/api/v1/branding`, {
      method: "PUT",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Failed to update branding");
    }
    return await res.json();
  }

  /**
   * Upload an image asset (PNG, JPG, WebP, SVG, ICO).
   */
  async uploadAsset(file: File, assetType: "logo" | "favicon" | "email_logo"): Promise<UploadAssetResponse> {
    const formData = new FormData();
    formData.append("file", file);

    const headers: HeadersInit = {};
    const token = getAuthToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const res = await fetch(`${this.baseUrl}/api/v1/branding/upload?asset_type=${assetType}`, {
      method: "POST",
      headers,
      credentials: "include",
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Failed to upload asset");
    }
    return await res.json();
  }

  /**
   * Roll back to a previous revision.
   */
  async rollback(version: number): Promise<{ success: boolean; branding: BrandConfig; message: string }> {
    const res = await fetch(`${this.baseUrl}/api/v1/branding/rollback/${version}`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || `Failed to rollback to v${version}`);
    }
    return await res.json();
  }

  /**
   * Reset branding to default ORBIT identity.
   */
  async resetToDefaults(): Promise<{ success: boolean; branding: BrandConfig; message: string }> {
    const res = await fetch(`${this.baseUrl}/api/v1/branding/reset`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Failed to reset branding");
    }
    return await res.json();
  }

  /**
   * Send a branded test email.
   */
  async sendTestEmail(
    recipientEmail: string,
    previewConfig?: BrandConfig
  ): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${this.baseUrl}/api/v1/branding/test-email`, {
      method: "POST",
      headers: getAuthHeaders(),
      credentials: "include",
      body: JSON.stringify({
        recipient_email: recipientEmail,
        preview_config: previewConfig,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Failed to send test email");
    }
    return await res.json();
  }
}

export const brandingService = new BrandingService();
