"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { ExecutionMode } from "@/lib/types";

export type ThemePreference = "light" | "dark" | "system";

interface PreferencesContextValue {
  theme: ThemePreference;
  resolvedTheme: "light" | "dark";
  defaultMode: ExecutionMode;
  hydrated: boolean;
  setTheme: (next: ThemePreference) => void;
  setDefaultMode: (next: ExecutionMode) => void;
  cycleQuickTheme: () => void;
}

const THEME_STORAGE_KEY = "falconleads_theme";
const MODE_STORAGE_KEY = "falconleads_default_mode";

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function resolveIsDark(pref: ThemePreference): boolean {
  if (pref === "dark") return true;
  if (pref === "light") return false;
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [defaultMode, setDefaultModeState] = useState<ExecutionMode>("replay");
  const [hydrated, setHydrated] = useState(false);

  const applyTheme = useCallback((pref: ThemePreference) => {
    const isDark = resolveIsDark(pref);
    document.documentElement.classList.toggle("dark", isDark);
    setResolvedTheme(isDark ? "dark" : "light");
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    const initialTheme: ThemePreference =
      savedTheme === "light" || savedTheme === "dark" || savedTheme === "system"
        ? savedTheme
        : "system";

    const savedMode = localStorage.getItem(MODE_STORAGE_KEY);
    const initialMode: ExecutionMode =
      savedMode === "live" || savedMode === "replay" ? savedMode : "replay";

    setThemeState(initialTheme);
    setDefaultModeState(initialMode);
    applyTheme(initialTheme);
    setHydrated(true);
  }, [applyTheme]);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [theme, applyTheme]);

  const setTheme = useCallback(
    (next: ThemePreference) => {
      setThemeState(next);
      localStorage.setItem(THEME_STORAGE_KEY, next);
      applyTheme(next);
    },
    [applyTheme]
  );

  const setDefaultMode = useCallback((next: ExecutionMode) => {
    setDefaultModeState(next);
    localStorage.setItem(MODE_STORAGE_KEY, next);
  }, []);

  const cycleQuickTheme = useCallback(() => {
    const next: ThemePreference = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
  }, [resolvedTheme, setTheme]);

  return (
    <PreferencesContext.Provider
      value={{
        theme,
        resolvedTheme,
        defaultMode,
        hydrated,
        setTheme,
        setDefaultMode,
        cycleQuickTheme,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }
  return ctx;
}
