import type { AppLanguage } from "@/lib/pos/types";

export type { AppLanguage };

export type TranslationParams = Record<string, string | number>;

export const LANGUAGE_COOKIE_NAME = "paman-kasir-lang";

export function parseAppLanguage(value?: string | null): AppLanguage {
  if (!value) return "ID";
  return value.toUpperCase() === "EN" ? "EN" : "ID";
}

export function getHtmlLang(language: AppLanguage): "id" | "en" {
  return language === "EN" ? "en" : "id";
}

export function interpolate(
  template: string,
  params?: TranslationParams,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      return String(params[key]);
    }
    return match;
  });
}
