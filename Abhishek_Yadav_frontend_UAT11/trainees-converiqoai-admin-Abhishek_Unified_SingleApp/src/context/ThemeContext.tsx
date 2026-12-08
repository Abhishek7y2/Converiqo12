"use client";

import type React from "react";
import { createContext, useState, useContext, useEffect, useCallback } from "react";
import {
  PREFS_STORAGE_KEY,
  type UserPreferences,
  DEFAULT_PREFS,
} from "@/context/PreferencesContext";

type Theme = "light" | "dark";

type ThemeContextType = {
  theme: Theme;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function patchPrefsTheme(resolved: Theme) {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    const base: UserPreferences = raw
      ? { ...DEFAULT_PREFS, ...JSON.parse(raw), inbox: { ...DEFAULT_PREFS.inbox, ...(JSON.parse(raw).inbox || {}) } }
      : { ...DEFAULT_PREFS };
    // Header toggle sets an explicit light/dark preference (not system)
    const next = { ...base, theme: resolved as UserPreferences["theme"] };
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    localStorage.setItem("theme", resolved);
  } catch {
    localStorage.setItem("theme", resolved);
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setTheme] = useState<Theme>("light");
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") as Theme | null;
    const initialTheme = savedTheme === "dark" || savedTheme === "light" ? savedTheme : "light";
    setTheme(initialTheme);
    setIsInitialized(true);
  }, []);

  // Keep in sync when PreferencesContext (or FOUC script) updates the class
  useEffect(() => {
    if (!isInitialized) return;
    const sync = () => {
      const isDark = document.documentElement.classList.contains("dark") ||
                     document.documentElement.getAttribute("data-theme") === "dark";
      setTheme(isDark ? "dark" : "light");
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, [isInitialized]);

  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem("theme", theme);
      if (theme === "dark") {
        document.documentElement.classList.add("dark");
        document.documentElement.setAttribute("data-theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        document.documentElement.setAttribute("data-theme", "light");
      }
    }
  }, [theme, isInitialized]);

  const toggleTheme = useCallback(() => {
    setTheme((prevTheme) => {
      const next = prevTheme === "light" ? "dark" : "light";
      patchPrefsTheme(next);
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
