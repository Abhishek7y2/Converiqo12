"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { ReactNode } from "react";
import {
  BrandConfig,
  DEFAULT_BRAND_CONFIG,
  brandingService,
} from "@/services/brandingService";

const DRAFT_STORAGE_KEY = "converiqo_brand_draft_v1";

interface BrandingContextType {
  /** Published (persisted) brand */
  branding: BrandConfig;
  /** Working draft (may differ from published) */
  draft: BrandConfig;
  /**
   * Brand tokens applied to the live admin chrome (sidebar/header/title).
   * Prefer draft while dirty so editors see changes immediately.
   */
  displayBranding: BrandConfig;
  isDirty: boolean;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  updateDraft: (updater: (prev: BrandConfig) => BrandConfig) => void;
  setDraftField: <K extends keyof BrandConfig>(field: K, value: BrandConfig[K]) => void;
  discardDraft: () => void;
  publishBranding: () => Promise<void>;
  resetToDefaults: () => Promise<void>;
  rollbackToVersion: (version: number) => Promise<void>;
  refreshBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

function hexToRgba(hex: string, alpha: number): string {
  try {
    const clean = hex.replace("#", "");
    if (clean.length === 3) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    if (clean.length === 6) {
      const r = parseInt(clean.substring(0, 2), 16);
      const g = parseInt(clean.substring(2, 4), 16);
      const b = parseInt(clean.substring(4, 6), 16);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return `rgba(51, 102, 204, ${alpha})`;
  } catch {
    return `rgba(51, 102, 204, ${alpha})`;
  }
}

function normalizeBrandConfig(raw?: Partial<BrandConfig> | null): BrandConfig {
  if (!raw) return DEFAULT_BRAND_CONFIG;
  return {
    ...DEFAULT_BRAND_CONFIG,
    ...raw,
    colors: { ...DEFAULT_BRAND_CONFIG.colors, ...(raw.colors || {}) },
    logos: { ...DEFAULT_BRAND_CONFIG.logos, ...(raw.logos || {}) },
    favicons: { ...DEFAULT_BRAND_CONFIG.favicons, ...(raw.favicons || {}) },
    email: {
      ...DEFAULT_BRAND_CONFIG.email,
      ...(raw.email || {}),
      header_logo_url:
        (raw.email?.header_logo_url || "").startsWith("http")
          ? raw.email!.header_logo_url
          : "/images/logo/converiqossss-logo.png",
    },
    auth_content: { ...DEFAULT_BRAND_CONFIG.auth_content, ...(raw.auth_content || {}) },
  };
}

function readSessionDraft(): BrandConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBrandConfig(JSON.parse(raw));
  } catch {
    return null;
  }
}

function writeSessionDraft(config: BrandConfig | null) {
  if (typeof window === "undefined") return;
  try {
    if (!config) {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } else {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(config));
    }
  } catch {
    // ignore quota / private mode
  }
}

export const BrandingProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [branding, setBranding] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);
  const [draft, setDraft] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Apply CSS custom properties to document root
  const applyBrandStyles = useCallback((config: BrandConfig) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const colors = config.colors || DEFAULT_BRAND_CONFIG.colors;

    const primary = colors.primary || "#465fff";
    const primaryHover = colors.primary_hover || "#3641f5";
    const primaryLight = colors.primary_light || hexToRgba(primary, 0.08);
    const primaryDark = colors.primary_dark || "#161950";
    const sidebarActive = colors.sidebar_active || primary;
    const headerAccent = colors.header_accent || primary;
    const darkAccent = colors.dark_mode_accent || "#7aa2e8";

    // 1. Core Brand tokens (full scale so Button disabled/hover states stay brand-aware)
    root.style.setProperty("--color-brand-25", primaryLight);
    root.style.setProperty("--color-brand-50", hexToRgba(primary, 0.08));
    root.style.setProperty("--color-brand-100", hexToRgba(primary, 0.15));
    root.style.setProperty("--color-brand-200", hexToRgba(primary, 0.25));
    root.style.setProperty("--color-brand-300", hexToRgba(primary, 0.45));
    root.style.setProperty("--color-brand-400", hexToRgba(primary, 0.7));
    root.style.setProperty("--color-brand-500", primary);
    root.style.setProperty("--color-brand-600", primaryHover);
    root.style.setProperty("--color-brand-700", primaryHover);
    root.style.setProperty("--color-brand-950", primaryDark);

    // 2. Semantic tokens for Sidebar, Header, Layout, and Buttons
    root.style.setProperty("--brand-primary", primary);
    root.style.setProperty("--brand-primary-hover", primaryHover);
    root.style.setProperty("--brand-sidebar-active", sidebarActive);
    root.style.setProperty("--brand-sidebar-bg", hexToRgba(sidebarActive, 0.10));
    root.style.setProperty("--brand-sidebar-dark-bg", hexToRgba(darkAccent, 0.16));
    root.style.setProperty("--brand-header-accent", headerAccent);
    root.style.setProperty("--brand-dark-accent", darkAccent);
    root.style.setProperty("--btn-primary-bg", primary);
    root.style.setProperty("--btn-primary-hover", primaryHover);
    root.style.setProperty("--btn-primary-fg", "#ffffff");
    root.style.setProperty("--btn-secondary-fg", primary);
    root.style.setProperty("--btn-secondary-border", hexToRgba(primary, 0.4));
    root.style.setProperty("--btn-secondary-hover-bg", hexToRgba(primary, 0.1));

    // 3. Map default blue utilities to brand theme so legacy blue buttons/badges/links adapt
    root.style.setProperty("--color-blue-600", primary);
    root.style.setProperty("--color-blue-500", primary);
    root.style.setProperty("--color-blue-700", primaryHover);
    root.style.setProperty("--color-blue-50", hexToRgba(primary, 0.08));
    root.style.setProperty("--color-blue-100", hexToRgba(primary, 0.16));

    // Update dynamic favicon in head
    const faviconLink = document.querySelector("link[rel*='icon']") as HTMLLinkElement | null;
    if (faviconLink && config.favicons?.favicon_ico) {
      faviconLink.href = `${config.favicons.favicon_ico}?v=${config.version || Date.now()}`;
    }
  }, []);

  // Initial load
  const refreshBranding = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await brandingService.getPublicBranding();
      const normalized = normalizeBrandConfig(data);
      setBranding(normalized);

      const sessionDraft = readSessionDraft();
      if (sessionDraft && JSON.stringify(sessionDraft) !== JSON.stringify(normalized)) {
        setDraft(sessionDraft);
        setIsDirty(true);
        applyBrandStyles(sessionDraft);
      } else {
        setDraft(normalized);
        setIsDirty(false);
        writeSessionDraft(null);
        applyBrandStyles(normalized);
      }
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : "Failed to load branding";
      setError(err);
      applyBrandStyles(DEFAULT_BRAND_CONFIG);
    } finally {
      setIsLoading(false);
    }
  }, [applyBrandStyles]);

  useEffect(() => {
    refreshBranding();
  }, [refreshBranding]);

  // Draft updates - real-time live preview
  const updateDraft = useCallback((updater: (prev: BrandConfig) => BrandConfig) => {
    setDraft((prev) => {
      const next = updater(prev);
      const dirty = JSON.stringify(next) !== JSON.stringify(branding);
      setIsDirty(dirty);
      applyBrandStyles(next);
      if (dirty) {
        writeSessionDraft(next);
      } else {
        writeSessionDraft(null);
      }
      return next;
    });
  }, [branding, applyBrandStyles]);

  const setDraftField = useCallback(
    <K extends keyof BrandConfig>(field: K, value: BrandConfig[K]) => {
      updateDraft((prev) => ({
        ...prev,
        [field]: value,
      }));
    },
    [updateDraft]
  );

  const discardDraft = useCallback(() => {
    setDraft(branding);
    setIsDirty(false);
    writeSessionDraft(null);
    applyBrandStyles(branding);
  }, [branding, applyBrandStyles]);

  // Actions
  const publishBranding = useCallback(async () => {
    try {
      setIsSaving(true);
      setError(null);
      const res = await brandingService.updateBranding(draft, branding.version);
      const normalized = normalizeBrandConfig(res.branding);
      setBranding(normalized);
      setDraft(normalized);
      setIsDirty(false);
      writeSessionDraft(null);
      applyBrandStyles(normalized);
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : "Failed to publish branding";
      setError(err);
      throw e;
    } finally {
      setIsSaving(false);
    }
  }, [draft, branding.version, applyBrandStyles]);

  const resetToDefaults = useCallback(async () => {
    try {
      setIsSaving(true);
      setError(null);
      const res = await brandingService.resetToDefaults();
      const normalized = normalizeBrandConfig(res.branding);
      setBranding(normalized);
      setDraft(normalized);
      setIsDirty(false);
      writeSessionDraft(null);
      applyBrandStyles(normalized);
    } catch (e: unknown) {
      const err = e instanceof Error ? e.message : "Failed to reset branding";
      setError(err);
      throw e;
    } finally {
      setIsSaving(false);
    }
  }, [applyBrandStyles]);

  const rollbackToVersion = useCallback(
    async (version: number) => {
      try {
        setIsSaving(true);
        setError(null);
        const res = await brandingService.rollback(version);
        const normalized = normalizeBrandConfig(res.branding);
        setBranding(normalized);
        setDraft(normalized);
        setIsDirty(false);
        writeSessionDraft(null);
        applyBrandStyles(normalized);
      } catch (e: unknown) {
        const err = e instanceof Error ? e.message : `Failed to rollback to revision v${version}`;
        setError(err);
        throw e;
      } finally {
        setIsSaving(false);
      }
    },
    [applyBrandStyles]
  );

  const displayBranding = isDirty ? draft : branding;

  return (
    <BrandingContext.Provider
      value={{
        branding,
        draft,
        displayBranding,
        isDirty,
        isLoading,
        isSaving,
        error,
        updateDraft,
        setDraftField,
        discardDraft,
        publishBranding,
        resetToDefaults,
        rollbackToVersion,
        refreshBranding,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
};

export const useBranding = () => {
  const context = useContext(BrandingContext);
  if (!context) {
    throw new Error("useBranding must be used within a BrandingProvider");
  }
  return context;
};
