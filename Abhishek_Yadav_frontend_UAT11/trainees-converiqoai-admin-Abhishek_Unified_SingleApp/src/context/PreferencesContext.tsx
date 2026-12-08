"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export const PREFS_STORAGE_KEY = "converiqo_user_prefs_v1";

export type ThemeMode = "system" | "light" | "dark";
export type DensityMode = "compact" | "comfortable";
export type TextSizeMode = "small" | "medium" | "large";
export type ContentWidthMode = "narrow" | "standard" | "full";
export type MotionMode = "system" | "reduced" | "full";
export type InterfaceFont = "inter" | "system" | "atkinson";
export type InboxTextSize = "small" | "medium" | "large";
export type InboxMessageWidth = "narrow" | "wide";

export interface UserPreferences {
  theme: ThemeMode;
  density: DensityMode;
  textSize: TextSizeMode;
  contentWidth: ContentWidthMode;
  motion: MotionMode;
  font: InterfaceFont;
  inbox: {
    textSize: InboxTextSize;
    messageWidth: InboxMessageWidth;
    playSound: boolean;
    sendWithEnter: boolean;
  };
  /** Local-only home redirect path after sign-in (optional) */
  homeDashboard?: string;
}

export const DEFAULT_PREFS: UserPreferences = {
  theme: "system",
  density: "compact",
  textSize: "medium",
  contentWidth: "standard",
  motion: "system",
  font: "inter",
  inbox: {
    textSize: "medium",
    messageWidth: "narrow",
    playSound: true,
    sendWithEnter: true,
  },
};

type PreferencesContextType = {
  prefs: UserPreferences;
  /** Immediate persist + apply; no toast */
  setPrefs: (patch: Partial<UserPreferences>) => void;
  setInboxPrefs: (patch: Partial<UserPreferences["inbox"]>) => void;
  resetPrefs: () => void;
  resolvedTheme: "light" | "dark";
};

const PreferencesContext = createContext<PreferencesContextType | undefined>(
  undefined
);

function readStored(): UserPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      // Migrate legacy theme key once
      const legacy = localStorage.getItem("theme");
      if (legacy === "light" || legacy === "dark") {
        return { ...DEFAULT_PREFS, theme: legacy };
      }
      return DEFAULT_PREFS;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      inbox: { ...DEFAULT_PREFS.inbox, ...(parsed.inbox || {}) },
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "light" || mode === "dark") return mode;
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function ensureAtkinsonFont() {
  if (typeof document === "undefined") return;
  if (document.getElementById("converiqo-font-atkinson")) return;
  const link = document.createElement("link");
  link.id = "converiqo-font-atkinson";
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap";
  document.head.appendChild(link);
}

/** Apply preference tokens to <html>. Safe to call from inline FOUC script twin. */
export function applyPreferencesToDocument(prefs: UserPreferences) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const resolved = resolveTheme(prefs.theme);

  root.classList.toggle("dark", resolved === "dark");
  if (prefs.theme === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", prefs.theme);
  }

  root.setAttribute("data-density", prefs.density);
  if (prefs.textSize === "medium") root.removeAttribute("data-text-size");
  else root.setAttribute("data-text-size", prefs.textSize);

  if (prefs.contentWidth === "standard") root.removeAttribute("data-content-width");
  else root.setAttribute("data-content-width", prefs.contentWidth);

  if (prefs.motion === "system") root.removeAttribute("data-motion");
  else root.setAttribute("data-motion", prefs.motion);

  if (prefs.font === "inter") root.removeAttribute("data-font");
  else root.setAttribute("data-font", prefs.font);
  if (prefs.font === "atkinson") ensureAtkinsonFont();

  root.setAttribute("data-inbox-text-size", prefs.inbox.textSize);
  root.setAttribute("data-inbox-message-width", prefs.inbox.messageWidth);

  try {
    // Keep ThemeContext / legacy readers in sync with resolved theme
    localStorage.setItem("theme", resolved);
  } catch {
    /* ignore quota */
  }
}

function persist(prefs: UserPreferences) {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [prefs, setPrefsState] = useState<UserPreferences>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const initial = readStored();
    setPrefsState(initial);
    applyPreferencesToDocument(initial);
    setReady(true);
  }, []);

  // Follow OS theme when mode is system
  useEffect(() => {
    if (!ready || prefs.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyPreferencesToDocument(prefs);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [ready, prefs]);

  const setPrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefsState((prev) => {
      const next: UserPreferences = {
        ...prev,
        ...patch,
        inbox: patch.inbox ? { ...prev.inbox, ...patch.inbox } : prev.inbox,
      };
      persist(next);
      applyPreferencesToDocument(next);
      return next;
    });
  }, []);

  const setInboxPrefs = useCallback(
    (patch: Partial<UserPreferences["inbox"]>) => {
      setPrefsState((prev) => {
        const next: UserPreferences = {
          ...prev,
          inbox: { ...prev.inbox, ...patch },
        };
        persist(next);
        applyPreferencesToDocument(next);
        return next;
      });
    },
    []
  );

  const resetPrefs = useCallback(() => {
    persist(DEFAULT_PREFS);
    applyPreferencesToDocument(DEFAULT_PREFS);
    setPrefsState(DEFAULT_PREFS);
  }, []);

  const resolvedTheme = useMemo(
    () => resolveTheme(prefs.theme),
    [prefs.theme]
  );

  const value = useMemo(
    () => ({ prefs, setPrefs, setInboxPrefs, resetPrefs, resolvedTheme }),
    [prefs, setPrefs, setInboxPrefs, resetPrefs, resolvedTheme]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
};

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return ctx;
}
