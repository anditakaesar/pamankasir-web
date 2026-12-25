import { describe, expect, test } from "bun:test";
import { RECEIPT_COLS } from "@/lib/pos/receipt-formatter";
import {
  formatChargeAdminSubtitle,
  MAX_WHATSAPP_TEMPLATE_LEN,
  normalizeChargeRules,
  updateStoreLanguageSchema,
  updateStorePrintModeSchema,
  updateStoreProfileSchema,
  updateStoreThemeSchema,
  updateStoreWhatsappSchema,
  upsertChargeSchema,
} from "@/lib/settings/schemas";
import {
  CALIBRATION_RULER_32,
  formatTestPrintReceipt,
} from "@/lib/settings/test-print";

describe("updateStoreProfileSchema", () => {
  test("accepts valid Kopi & Co. profile", () => {
    const res = updateStoreProfileSchema.safeParse({
      name: "Kopi & Co.",
      address: "Jl. Senopati No. 45, Jakarta Selatan",
      phone: "+62 812-3456-7890",
    });
    expect(res.success).toBe(true);
  });

  test("rejects short name, address, or phone", () => {
    expect(
      updateStoreProfileSchema.safeParse({
        name: "A",
        address: "Jl. Senopati No. 45",
        phone: "0812345678",
      }).success,
    ).toBe(false);

    expect(
      updateStoreProfileSchema.safeParse({
        name: "Kopi",
        address: "Jl.",
        phone: "0812345678",
      }).success,
    ).toBe(false);

    expect(
      updateStoreProfileSchema.safeParse({
        name: "Kopi",
        address: "Jl. Senopati No. 45",
        phone: "12345",
      }).success,
    ).toBe(false);
  });
});

describe("charge schemas & rules", () => {
  test("validates PERCENTAGE bounds 0..100", () => {
    expect(
      upsertChargeSchema.safeParse({
        name: "Pajak (PB1)",
        pricingType: "PERCENTAGE",
        value: 10,
        autoApply: true,
        isActive: true,
      }).success,
    ).toBe(true);

    expect(
      upsertChargeSchema.safeParse({
        name: "Pajak",
        pricingType: "PERCENTAGE",
        value: 101,
      }).success,
    ).toBe(false);

    expect(
      upsertChargeSchema.safeParse({
        name: "Pajak",
        pricingType: "PERCENTAGE",
        value: -1,
      }).success,
    ).toBe(false);
  });

  test("forces value = 0 and autoApply = false for OPEN pricing", () => {
    expect(
      normalizeChargeRules({
        pricingType: "OPEN",
        value: 15000,
        autoApply: true,
      }),
    ).toEqual({ value: 0, autoApply: false });

    expect(
      normalizeChargeRules({
        pricingType: "FIXED",
        value: 2000,
        autoApply: true,
      }),
    ).toEqual({ value: 2000, autoApply: true });
  });

  test("formats admin subtitles for all pricing types", () => {
    expect(
      formatChargeAdminSubtitle({
        pricingType: "PERCENTAGE",
        value: 10,
        autoApply: true,
      }),
    ).toBe("Persentase • 10% dari subtotal setelah diskon • Otomatis");

    expect(
      formatChargeAdminSubtitle({
        pricingType: "FIXED",
        value: 2000,
        autoApply: false,
      }),
    ).toBe("Nominal Tetap • Rp 2.000 • Opsional");

    expect(
      formatChargeAdminSubtitle({
        pricingType: "OPEN",
        value: 0,
        autoApply: false,
      }),
    ).toBe("Nominal Bebas • Diisi per pesanan • Opsional");
  });
});

describe("formatTestPrintReceipt", () => {
  test("produces exact 32-column calibration ruler and bounded lines", () => {
    const receipt = formatTestPrintReceipt({
      storeName: "Kopi & Co.",
      address: "Jl. Senopati No. 45, Jakarta Selatan",
      phone: "+62 812-3456-7890",
      printedAt: "2026-12-23T09:41:00+07:00",
    });

    expect(CALIBRATION_RULER_32.length).toBe(RECEIPT_COLS);
    expect(receipt.plainText).toContain("KOPI & CO.");
    expect(receipt.plainText).toContain("*** UJI CETAK 58MM ***");
    expect(receipt.plainText).toContain(CALIBRATION_RULER_32);

    for (const line of receipt.lines) {
      expect(line.text.length).toBeLessThanOrEqual(RECEIPT_COLS);
    }
  });
});

describe("updateStoreWhatsappSchema", () => {
  test("accepts valid channel and template within max length", () => {
    const res = updateStoreWhatsappSchema.safeParse({
      whatsappChannel: "WA_WEB",
      whatsappTemplate: "Transfer BCA 1234567890",
    });
    expect(res.success).toBe(true);

    expect(
      updateStoreWhatsappSchema.safeParse({
        whatsappChannel: "CLIPBOARD",
        whatsappTemplate: "",
      }).success,
    ).toBe(true);
  });

  test("rejects unknown channel and oversized template", () => {
    expect(
      updateStoreWhatsappSchema.safeParse({
        whatsappChannel: "SMS",
        whatsappTemplate: "hi",
      }).success,
    ).toBe(false);

    expect(
      updateStoreWhatsappSchema.safeParse({
        whatsappChannel: "WA_WEB",
        whatsappTemplate: "a".repeat(MAX_WHATSAPP_TEMPLATE_LEN + 1),
      }).success,
    ).toBe(false);
  });
});

describe("updateStoreLanguageSchema", () => {
  test("accepts ID and EN and rejects unsupported locales", () => {
    expect(
      updateStoreLanguageSchema.safeParse({ language: "ID" }).success,
    ).toBe(true);
    expect(
      updateStoreLanguageSchema.safeParse({ language: "EN" }).success,
    ).toBe(true);
    expect(
      updateStoreLanguageSchema.safeParse({ language: "JP" }).success,
    ).toBe(false);
  });
});

describe("updateStorePrintModeSchema", () => {
  test("accepts valid print modes and rejects invalid ones", () => {
    expect(
      updateStorePrintModeSchema.safeParse({ printMode: "BROWSER_58MM" })
        .success,
    ).toBe(true);
    expect(
      updateStorePrintModeSchema.safeParse({ printMode: "WEB_BLUETOOTH" })
        .success,
    ).toBe(true);
    expect(
      updateStorePrintModeSchema.safeParse({ printMode: "WEB_USB" }).success,
    ).toBe(true);
    expect(
      updateStorePrintModeSchema.safeParse({ printMode: "AIRPRINT" }).success,
    ).toBe(false);
  });
});

describe("updateStoreThemeSchema", () => {
  test("accepts all 6 predefined themes and rejects unknown themes", () => {
    for (const theme of [
      "TEAL",
      "ESPRESSO",
      "MATCHA",
      "TERRACOTTA",
      "MIDNIGHT",
      "OBSIDIAN",
    ]) {
      expect(updateStoreThemeSchema.safeParse({ theme }).success).toBe(true);
    }

    expect(updateStoreThemeSchema.safeParse({ theme: "NEON" }).success).toBe(
      false,
    );
    expect(updateStoreThemeSchema.safeParse({ theme: "teal" }).success).toBe(
      false,
    );
  });
});
