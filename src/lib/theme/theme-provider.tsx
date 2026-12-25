"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getThemeDataAttribute,
  getThemeDefinition,
  THEME_COOKIE_NAME,
  type AppTheme,
} from "./themes";

function applyThemeToDom(theme: AppTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = getThemeDataAttribute(theme);

  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta) {
    meta.content = getThemeDefinition(theme).themeColor;
  }
}

function writeThemeCookie(theme: AppTheme) {
  if (typeof document === "undefined") return;
  document.cookie = `${THEME_COOKIE_NAME}=${theme}; path=/; max-age=31536000; samesite=lax`;
}

export interface ThemeContextValue {
  savedTheme: AppTheme;
  activeTheme: AppTheme;
  isPreviewing: boolean;
  previewTheme: (next: AppTheme) => void;
  clearPreview: () => void;
  commitTheme: (next: AppTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  initialTheme: AppTheme;
  syncCookie?: boolean;
  children: ReactNode;
}

export function ThemeProvider({
  initialTheme,
  syncCookie = false,
  children,
}: ThemeProviderProps) {
  const [savedOverride, setSavedOverride] = useState<{
    base: AppTheme;
    value: AppTheme;
  } | null>(null);
  const [preview, setPreview] = useState<AppTheme | null>(null);

  const savedTheme =
    savedOverride && savedOverride.base === initialTheme
      ? savedOverride.value
      : initialTheme;
  const activeTheme = preview ?? savedTheme;

  useEffect(() => {
    applyThemeToDom(activeTheme);
  }, [activeTheme]);

  useEffect(() => {
    if (syncCookie) {
      writeThemeCookie(savedTheme);
    }
  }, [savedTheme, syncCookie]);

  const previewTheme = useCallback(
    (next: AppTheme) => {
      setPreview(next === savedTheme ? null : next);
      applyThemeToDom(next);
    },
    [savedTheme],
  );

  const clearPreview = useCallback(() => {
    setPreview(null);
    applyThemeToDom(savedTheme);
  }, [savedTheme]);

  const commitTheme = useCallback(
    (next: AppTheme) => {
      setSavedOverride({ base: initialTheme, value: next });
      setPreview(null);
      applyThemeToDom(next);
      writeThemeCookie(next);
    },
    [initialTheme],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      savedTheme,
      activeTheme,
      isPreviewing: preview !== null && preview !== savedTheme,
      previewTheme,
      clearPreview,
      commitTheme,
    }),
    [savedTheme, activeTheme, preview, previewTheme, clearPreview, commitTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }
  return ctx;
}
