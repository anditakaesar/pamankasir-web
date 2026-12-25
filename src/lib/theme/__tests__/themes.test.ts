import { describe, expect, it } from "bun:test";
import {
  APP_THEMES,
  DEFAULT_APP_THEME,
  getThemeDataAttribute,
  getThemeDefinition,
  getThemeDescription,
  getThemeLabel,
  parseAppTheme,
  THEME_LIST,
} from "../themes";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

describe("theme registry and helpers", () => {
  it("exposes 6 curated themes (4 light and 2 dark)", () => {
    expect(APP_THEMES).toEqual([
      "TEAL",
      "ESPRESSO",
      "MATCHA",
      "TERRACOTTA",
      "MIDNIGHT",
      "OBSIDIAN",
    ]);
    expect(THEME_LIST).toHaveLength(6);
    expect(THEME_LIST.filter((t) => t.mode === "light")).toHaveLength(4);
    expect(THEME_LIST.filter((t) => t.mode === "dark")).toHaveLength(2);
  });

  it("defines valid hex colors and bilingual labels for every theme", () => {
    for (const id of APP_THEMES) {
      const def = getThemeDefinition(id);
      expect(def.id).toBe(id);
      expect(def.dataTheme).toBe(id.toLowerCase());
      expect(def.themeColor).toMatch(HEX_COLOR_RE);
      expect(getThemeLabel(id, "ID").length).toBeGreaterThan(0);
      expect(getThemeLabel(id, "EN").length).toBeGreaterThan(0);
      expect(getThemeDescription(id, "ID").length).toBeGreaterThan(0);
      expect(getThemeDescription(id, "EN").length).toBeGreaterThan(0);

      for (const hex of Object.values(def.preview)) {
        expect(hex).toMatch(HEX_COLOR_RE);
      }
    }
  });

  it("parses valid theme values case-insensitively and falls back to TEAL", () => {
    expect(parseAppTheme("ESPRESSO")).toBe("ESPRESSO");
    expect(parseAppTheme("midnight")).toBe("MIDNIGHT");
    expect(parseAppTheme("  Obsidian  ")).toBe("OBSIDIAN");
    expect(parseAppTheme("")).toBe(DEFAULT_APP_THEME);
    expect(parseAppTheme(null)).toBe(DEFAULT_APP_THEME);
    expect(parseAppTheme(undefined)).toBe(DEFAULT_APP_THEME);
    expect(parseAppTheme("UNKNOWN_THEME")).toBe(DEFAULT_APP_THEME);
  });

  it("maps themes to lowercase data-theme attributes", () => {
    expect(getThemeDataAttribute("TEAL")).toBe("teal");
    expect(getThemeDataAttribute("TERRACOTTA")).toBe("terracotta");
    expect(getThemeDataAttribute("MIDNIGHT")).toBe("midnight");
  });
});
