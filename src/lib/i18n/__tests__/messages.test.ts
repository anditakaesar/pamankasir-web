import { describe, expect, test } from "bun:test";
import { messagesEn } from "../messages-en";
import { messagesId, type TranslationKey } from "../messages-id";
import { interpolate, parseAppLanguage } from "../types";

function extractPlaceholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

describe("i18n messages parity", () => {
  const idKeys = Object.keys(messagesId).sort() as TranslationKey[];
  const enKeys = Object.keys(messagesEn).sort() as TranslationKey[];

  test("messagesEn defines the exact same key set as messagesId", () => {
    expect(enKeys).toEqual(idKeys);
  });

  test("all translations are non-empty strings", () => {
    for (const key of idKeys) {
      expect(messagesId[key].trim().length).toBeGreaterThan(0);
      expect(messagesEn[key].trim().length).toBeGreaterThan(0);
    }
  });

  test("placeholder tokens match between ID and EN for every key", () => {
    for (const key of idKeys) {
      expect(extractPlaceholders(messagesEn[key])).toEqual(
        extractPlaceholders(messagesId[key]),
      );
    }
  });
});

describe("i18n helpers", () => {
  test("interpolate replaces known tokens and preserves unknown ones", () => {
    expect(
      interpolate("Hello {name} ({count})", { name: "Andi", count: 3 }),
    ).toBe("Hello Andi (3)");
    expect(interpolate("Hi {missing}", {})).toBe("Hi {missing}");
  });

  test("parseAppLanguage defaults safely to ID", () => {
    expect(parseAppLanguage("EN")).toBe("EN");
    expect(parseAppLanguage("en")).toBe("EN");
    expect(parseAppLanguage("ID")).toBe("ID");
    expect(parseAppLanguage("fr")).toBe("ID");
    expect(parseAppLanguage(null)).toBe("ID");
    expect(parseAppLanguage(undefined)).toBe("ID");
  });
});
