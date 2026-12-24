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
import { messagesEn } from "./messages-en";
import { messagesId, type TranslationKey } from "./messages-id";
import {
  getHtmlLang,
  interpolate,
  LANGUAGE_COOKIE_NAME,
  type AppLanguage,
  type TranslationParams,
} from "./types";

const DICTIONARIES: Record<AppLanguage, Record<TranslationKey, string>> = {
  ID: messagesId,
  EN: messagesEn,
};

function writeLanguageCookie(language: AppLanguage) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = getHtmlLang(language);
  document.cookie = `${LANGUAGE_COOKIE_NAME}=${language}; path=/; max-age=31536000; samesite=lax`;
}

export interface I18nContextValue {
  language: AppLanguage;
  setLanguage: (next: AppLanguage) => void;
  t: (key: TranslationKey, params?: TranslationParams) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  initialLanguage: AppLanguage;
  syncCookie?: boolean;
  children: ReactNode;
}

export function I18nProvider({
  initialLanguage,
  syncCookie = false,
  children,
}: I18nProviderProps) {
  const [override, setOverride] = useState<{
    base: AppLanguage;
    value: AppLanguage;
  } | null>(null);

  const language =
    override && override.base === initialLanguage
      ? override.value
      : initialLanguage;

  useEffect(() => {
    document.documentElement.lang = getHtmlLang(language);
    if (syncCookie) {
      writeLanguageCookie(language);
    }
  }, [language, syncCookie]);

  const setLanguage = useCallback(
    (next: AppLanguage) => {
      setOverride({ base: initialLanguage, value: next });
      writeLanguageCookie(next);
    },
    [initialLanguage],
  );

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams): string => {
      const template = DICTIONARIES[language][key] ?? messagesId[key] ?? key;
      return interpolate(template, params);
    },
    [language],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      t,
    }),
    [language, setLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider.");
  }
  return ctx;
}
