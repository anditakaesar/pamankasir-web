import type { AppLanguage, AppTheme } from "@/lib/pos/types";

export type { AppTheme };

export const THEME_COOKIE_NAME = "paman-kasir-theme";
export const DEFAULT_APP_THEME: AppTheme = "TEAL";

export const APP_THEMES: readonly AppTheme[] = [
  "TEAL",
  "ESPRESSO",
  "MATCHA",
  "TERRACOTTA",
  "MIDNIGHT",
  "OBSIDIAN",
] as const;

export type ThemeMode = "light" | "dark";

export interface ThemePreviewPalette {
  canvas: string;
  surface: string;
  surfaceTonal: string;
  primary: string;
  activePill: string;
  inkPrimary: string;
  inkMuted: string;
  borderSubtle: string;
}

export interface ThemeDefinition {
  id: AppTheme;
  dataTheme: string;
  mode: ThemeMode;
  nameId: string;
  nameEn: string;
  descriptionId: string;
  descriptionEn: string;
  themeColor: string;
  preview: ThemePreviewPalette;
}

export const THEME_DEFINITIONS: Record<AppTheme, ThemeDefinition> = {
  TEAL: {
    id: "TEAL",
    dataTheme: "teal",
    mode: "light",
    nameId: "Paman Teal",
    nameEn: "Paman Teal",
    descriptionId: "Tema klasik Paman Kasir — bersih, segar, dan mudah dibaca.",
    descriptionEn: "Classic Paman Kasir look — crisp, fresh, and easy to scan.",
    themeColor: "#006a60",
    preview: {
      canvas: "#f6f8f8",
      surface: "#ffffff",
      surfaceTonal: "#eef2f2",
      primary: "#006a60",
      activePill: "#d1e8e4",
      inkPrimary: "#171d1c",
      inkMuted: "#64748b",
      borderSubtle: "#e2e8f0",
    },
  },
  ESPRESSO: {
    id: "ESPRESSO",
    dataTheme: "espresso",
    mode: "light",
    nameId: "Espresso",
    nameEn: "Espresso",
    descriptionId: "Nuansa kopi hangat dengan latar krem untuk kafe & bakery.",
    descriptionEn: "Warm coffee roast tones with creamy canvas for cafes & bakeries.",
    themeColor: "#6f4e37",
    preview: {
      canvas: "#faf7f2",
      surface: "#fffdf9",
      surfaceTonal: "#f1ebe1",
      primary: "#6f4e37",
      activePill: "#eadbd0",
      inkPrimary: "#261c15",
      inkMuted: "#7d6b5d",
      borderSubtle: "#e8dfd5",
    },
  },
  MATCHA: {
    id: "MATCHA",
    dataTheme: "matcha",
    mode: "light",
    nameId: "Matcha",
    nameEn: "Matcha",
    descriptionId: "Hijau botani lembut yang cocok untuk kedai teh, jus, dan buah.",
    descriptionEn: "Soft botanical greens ideal for tea bars, juice, and fresh produce.",
    themeColor: "#2d6a4f",
    preview: {
      canvas: "#f4f8f5",
      surface: "#ffffff",
      surfaceTonal: "#e9f1ec",
      primary: "#2d6a4f",
      activePill: "#d4e8dc",
      inkPrimary: "#16231c",
      inkMuted: "#5f7368",
      borderSubtle: "#dce6df",
    },
  },
  TERRACOTTA: {
    id: "TERRACOTTA",
    dataTheme: "terracotta",
    mode: "light",
    nameId: "Terracotta",
    nameEn: "Terracotta",
    descriptionId: "Aksen terakota energik dengan latar batu pasir untuk bistro & retail.",
    descriptionEn: "Energetic terracotta accent on warm sandstone for bistros & retail.",
    themeColor: "#b84a27",
    preview: {
      canvas: "#fbf6f3",
      surface: "#fffdfb",
      surfaceTonal: "#f4eae4",
      primary: "#b84a27",
      activePill: "#f5dbd0",
      inkPrimary: "#291a14",
      inkMuted: "#84685c",
      borderSubtle: "#ecdcd4",
    },
  },
  MIDNIGHT: {
    id: "MIDNIGHT",
    dataTheme: "midnight",
    mode: "dark",
    nameId: "Midnight Teal",
    nameEn: "Midnight Teal",
    descriptionId: "Mode gelap biru malam dengan aksen teal yang nyaman di cahaya redup.",
    descriptionEn: "Deep midnight-slate dark mode with teal accents for low-light counters.",
    themeColor: "#0b1220",
    preview: {
      canvas: "#0b1220",
      surface: "#131c2e",
      surfaceTonal: "#1f2d45",
      primary: "#0c877c",
      activePill: "#164246",
      inkPrimary: "#f1f5f9",
      inkMuted: "#94a3b8",
      borderSubtle: "#24324a",
    },
  },
  OBSIDIAN: {
    id: "OBSIDIAN",
    dataTheme: "obsidian",
    mode: "dark",
    nameId: "Obsidian Amber",
    nameEn: "Obsidian Amber",
    descriptionId: "Mode gelap arang hangat dengan aksen amber elegan untuk lounge & bar.",
    descriptionEn: "Warm charcoal dark mode with burnt amber accents for evening venues.",
    themeColor: "#111113",
    preview: {
      canvas: "#111113",
      surface: "#1a1a1e",
      surfaceTonal: "#2a2a30",
      primary: "#c26a0a",
      activePill: "#3b2814",
      inkPrimary: "#f5f5f4",
      inkMuted: "#a8a29e",
      borderSubtle: "#2e2e34",
    },
  },
};

export const THEME_LIST: readonly ThemeDefinition[] = APP_THEMES.map(
  (id) => THEME_DEFINITIONS[id],
);

const VALID_THEME_SET = new Set<string>(APP_THEMES);

export function parseAppTheme(value?: string | null): AppTheme {
  if (!value) return DEFAULT_APP_THEME;
  const normalized = value.trim().toUpperCase();
  if (VALID_THEME_SET.has(normalized)) {
    return normalized as AppTheme;
  }
  return DEFAULT_APP_THEME;
}

export function getThemeDefinition(theme: AppTheme): ThemeDefinition {
  return THEME_DEFINITIONS[theme] ?? THEME_DEFINITIONS[DEFAULT_APP_THEME];
}

export function getThemeDataAttribute(theme: AppTheme): string {
  return getThemeDefinition(theme).dataTheme;
}

export function getThemeLabel(
  theme: AppTheme,
  language: AppLanguage = "ID",
): string {
  const def = getThemeDefinition(theme);
  return language === "EN" ? def.nameEn : def.nameId;
}

export function getThemeDescription(
  theme: AppTheme,
  language: AppLanguage = "ID",
): string {
  const def = getThemeDefinition(theme);
  return language === "EN" ? def.descriptionEn : def.descriptionId;
}
