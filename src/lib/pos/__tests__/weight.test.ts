import { describe, expect, test } from "bun:test";
import {
  formatGramsForInput,
  formatMenuPrice,
  formatWeightGrams,
  formatWeightRateLine,
  getDefaultWeightInputUnit,
  getWeightPresets,
  getWeightUnitGrams,
  MAX_WEIGHT_GRAMS,
  parseWeightInputToGrams,
} from "../weight";

describe("weight helpers", () => {
  test("maps weight units to exact integer gram denominators", () => {
    expect(getWeightUnitGrams("KG")).toBe(1000);
    expect(getWeightUnitGrams("ONS_100G")).toBe(100);
    expect(getWeightUnitGrams("GRAM")).toBe(1);
    expect(getDefaultWeightInputUnit("KG")).toBe("KG");
    expect(getDefaultWeightInputUnit("ONS_100G")).toBe("GRAM");
    expect(getDefaultWeightInputUnit("GRAM")).toBe("GRAM");
  });

  test("parses kg and gram inputs with comma or dot decimals", () => {
    expect(parseWeightInputToGrams("0,75", "KG")).toBe(750);
    expect(parseWeightInputToGrams("0.75", "KG")).toBe(750);
    expect(parseWeightInputToGrams("1.25", "KG")).toBe(1250);
    expect(parseWeightInputToGrams("2", "KG")).toBe(2000);
    expect(parseWeightInputToGrams("500", "GRAM")).toBe(500);
    expect(parseWeightInputToGrams("125.6", "GRAM")).toBe(126);

    // Rejects invalid, zero, negative, or out-of-bounds values
    expect(parseWeightInputToGrams("", "KG")).toBeNull();
    expect(parseWeightInputToGrams("0", "KG")).toBeNull();
    expect(parseWeightInputToGrams("-1", "KG")).toBeNull();
    expect(parseWeightInputToGrams("1.2.3", "KG")).toBeNull();
    expect(parseWeightInputToGrams("abc", "GRAM")).toBeNull();
    expect(parseWeightInputToGrams("1001", "KG")).toBeNull();
    expect(parseWeightInputToGrams(String(MAX_WEIGHT_GRAMS + 1), "GRAM")).toBeNull();
  });

  test("formats weight and menu prices cleanly across locales", () => {
    expect(formatMenuPrice(45000, "UNIT", null)).toBe("Rp 45.000");
    expect(formatMenuPrice(45000, "WEIGHT", "KG")).toBe("Rp 45.000/kg");
    expect(formatMenuPrice(8000, "WEIGHT", "ONS_100G")).toBe("Rp 8.000/100g");
    expect(formatMenuPrice(500, "WEIGHT", "GRAM")).toBe("Rp 500/g");

    expect(formatWeightGrams(750, "KG", "ID")).toBe("0,75 kg");
    expect(formatWeightGrams(750, "KG", "EN")).toBe("0.75 kg");
    expect(formatWeightGrams(1000, "KG", "ID")).toBe("1 kg");
    expect(formatWeightGrams(250, "ONS_100G", "ID")).toBe("250 g");
    expect(formatWeightGrams(1250, "GRAM", "ID")).toBe("1.250 g");

    expect(formatWeightRateLine(750, "KG", 45000, "ID")).toBe(
      "0,75 kg x Rp 45.000/kg",
    );
    expect(formatGramsForInput(750, "KG", "ID")).toBe("0,75");
    expect(formatGramsForInput(750, "KG", "EN")).toBe("0.75");
    expect(formatGramsForInput(750, "GRAM", "ID")).toBe("750");
  });

  test("provides non-empty presets for each unit", () => {
    expect(getWeightPresets("KG").length).toBeGreaterThanOrEqual(4);
    expect(getWeightPresets("ONS_100G").length).toBeGreaterThanOrEqual(4);
    expect(getWeightPresets("GRAM").length).toBeGreaterThanOrEqual(4);
  });
});
