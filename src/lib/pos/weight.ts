import { formatIdr } from "@/lib/format";
import type { AppLanguage, PosPricingMode, PosWeightUnit } from "./types";

export const MIN_WEIGHT_GRAMS = 1;
export const MAX_WEIGHT_GRAMS = 1_000_000; // 1,000 kg

export type WeightInputUnit = "KG" | "GRAM";

export interface WeightPreset {
  grams: number;
  label: string;
}

export function getWeightUnitGrams(unit: PosWeightUnit): number {
  switch (unit) {
    case "KG":
      return 1000;
    case "ONS_100G":
      return 100;
    case "GRAM":
      return 1;
  }
}

export function getWeightUnitSuffix(unit: PosWeightUnit): string {
  switch (unit) {
    case "KG":
      return "/kg";
    case "ONS_100G":
      return "/100g";
    case "GRAM":
      return "/g";
  }
}

export function getWeightUnitLabel(
  unit: PosWeightUnit,
  language: AppLanguage = "ID",
): string {
  switch (unit) {
    case "KG":
      return "per kg";
    case "ONS_100G":
      return language === "EN" ? "per 100g" : "per 100g (ons)";
    case "GRAM":
      return "per g";
  }
}

export function getDefaultWeightInputUnit(unit: PosWeightUnit): WeightInputUnit {
  return unit === "KG" ? "KG" : "GRAM";
}

export function getWeightPresets(unit: PosWeightUnit): WeightPreset[] {
  switch (unit) {
    case "KG":
      return [
        { grams: 250, label: "250 g" },
        { grams: 500, label: "500 g" },
        { grams: 1000, label: "1 kg" },
        { grams: 2000, label: "2 kg" },
      ];
    case "ONS_100G":
      return [
        { grams: 100, label: "100 g" },
        { grams: 250, label: "250 g" },
        { grams: 500, label: "500 g" },
        { grams: 1000, label: "1 kg" },
      ];
    case "GRAM":
      return [
        { grams: 50, label: "50 g" },
        { grams: 100, label: "100 g" },
        { grams: 250, label: "250 g" },
        { grams: 500, label: "500 g" },
      ];
  }
}

export function formatMenuPrice(
  priceIdr: number,
  pricingMode: PosPricingMode = "UNIT",
  weightUnit?: PosWeightUnit | null,
): string {
  const base = formatIdr(priceIdr);
  if (pricingMode === "WEIGHT" && weightUnit) {
    return `${base}${getWeightUnitSuffix(weightUnit)}`;
  }
  return base;
}

/**
 * Formats integer grams for UI badges, tickets, and receipts.
 * - `KG` items display in kg with up to 3 trimmed decimals (e.g. `0,75 kg`, `1,5 kg`, `1 kg`).
 * - `ONS_100G` and `GRAM` items display in integer grams (e.g. `250 g`, `1.250 g`).
 */
export function formatWeightGrams(
  weightGrams: number,
  weightUnit: PosWeightUnit = "KG",
  language: AppLanguage = "ID",
): string {
  const safeGrams = Math.max(0, Math.round(weightGrams));
  const locale = language === "EN" ? "en-US" : "id-ID";

  if (weightUnit === "KG") {
    const kg = safeGrams / 1000;
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    }).format(kg);
    return `${formatted} kg`;
  }

  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(safeGrams);
  return `${formatted} g`;
}

export function formatWeightRateLine(
  weightGrams: number,
  weightUnit: PosWeightUnit,
  unitPriceIdr: number,
  language: AppLanguage = "ID",
): string {
  const weightText = formatWeightGrams(weightGrams, weightUnit, language);
  const rateText = formatMenuPrice(unitPriceIdr, "WEIGHT", weightUnit);
  return `${weightText} x ${rateText}`;
}

/**
 * Converts integer grams to a clean input string for a given input unit (`KG` or `GRAM`).
 */
export function formatGramsForInput(
  weightGrams: number,
  inputUnit: WeightInputUnit,
  language: AppLanguage = "ID",
): string {
  if (!Number.isFinite(weightGrams) || weightGrams <= 0) return "";
  const safeGrams = Math.round(weightGrams);
  if (inputUnit === "GRAM") {
    return String(safeGrams);
  }
  const kg = safeGrams / 1000;
  const raw = Number(kg.toFixed(3)).toString();
  return language === "EN" ? raw : raw.replace(".", ",");
}

/**
 * Parses a cashier's weight input string into integer grams.
 * Accepts both comma (`,`) and dot (`.`) as decimal separators.
 * Returns `null` if the input is empty, non-numeric, <= 0, or exceeds MAX_WEIGHT_GRAMS.
 */
export function parseWeightInputToGrams(
  raw: string,
  inputUnit: WeightInputUnit,
): number | null {
  const trimmed = raw.trim().replace(/\s+/g, "");
  if (!trimmed) return null;

  // Allow digits with at most one decimal separator (comma or dot)
  const normalized = trimmed.replace(",", ".");
  if (!/^\d*(\.\d*)?$/.test(normalized) || normalized === ".") {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  const grams =
    inputUnit === "KG" ? Math.round(parsed * 1000) : Math.round(parsed);

  if (grams < MIN_WEIGHT_GRAMS || grams > MAX_WEIGHT_GRAMS) {
    return null;
  }

  return grams;
}
