export interface CategoryToneStyle {
  bgClass: string;
  fgClass: string;
}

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
};

const DEFAULT_TONE: CategoryToneStyle = {
  bgClass: "bg-surface-tonal",
  fgClass: "text-ink-secondary",
};

export function getCategoryToneStyle(colorTone: string): CategoryToneStyle {
  return TONE_MAP[colorTone.toLowerCase()] ?? DEFAULT_TONE;
}
