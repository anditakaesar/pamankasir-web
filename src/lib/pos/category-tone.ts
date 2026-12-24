export interface CategoryToneStyle {
  bgClass: string;
  fgClass: string;
}

export const CATEGORY_ICON_KEYS = [
  "coffee",
  "leaf",
  "croissant",
  "utensils",
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const CATEGORY_ICON_OPTIONS: ReadonlyArray<{
  key: CategoryIconKey;
  label: string;
}> = [
  { key: "coffee", label: "Kopi" },
  { key: "leaf", label: "Teh" },
  { key: "croissant", label: "Roti" },
  { key: "utensils", label: "Umum" },
];

export const CATEGORY_TONE_KEYS = [
  "coffee",
  "tea",
  "bakery",
  "neutral",
] as const;

export type CategoryToneKey = (typeof CATEGORY_TONE_KEYS)[number];

export const CATEGORY_TONE_OPTIONS: ReadonlyArray<{
  key: CategoryToneKey;
  label: string;
  bgClass: string;
  fgClass: string;
}> = [
  {
    key: "coffee",
    label: "Cokelat",
    bgClass: "bg-cat-coffee-bg",
    fgClass: "text-cat-coffee-fg",
  },
  {
    key: "tea",
    label: "Hijau",
    bgClass: "bg-cat-tea-bg",
    fgClass: "text-cat-tea-fg",
  },
  {
    key: "bakery",
    label: "Amber",
    bgClass: "bg-cat-bakery-bg",
    fgClass: "text-cat-bakery-fg",
  },
  {
    key: "neutral",
    label: "Netral",
    bgClass: "bg-surface-tonal",
    fgClass: "text-ink-secondary",
  },
];

const TONE_MAP: Record<string, CategoryToneStyle> = {
  coffee: {
    bgClass: "bg-cat-coffee-bg",
    fgClass: "text-cat-coffee-fg",
  },
  tea: {
    bgClass: "bg-cat-tea-bg",
    fgClass: "text-cat-tea-fg",
  },
  bakery: {
    bgClass: "bg-cat-bakery-bg",
    fgClass: "text-cat-bakery-fg",
  },
  neutral: {
    bgClass: "bg-surface-tonal",
    fgClass: "text-ink-secondary",
  },
};

const DEFAULT_TONE: CategoryToneStyle = TONE_MAP.neutral;

export function getCategoryToneStyle(colorTone: string): CategoryToneStyle {
  return TONE_MAP[colorTone.toLowerCase()] ?? DEFAULT_TONE;
}
