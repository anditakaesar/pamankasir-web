import { describe, expect, it } from "bun:test";
import { formatThermalReceipt } from "@/lib/pos/receipt-formatter";
import { CALIBRATION_RULER_32 } from "@/lib/settings/test-print";
import {
  ALIGN_CENTER,
  ALIGN_LEFT,
  BOLD_OFF,
  BOLD_ON,
  CUT_PARTIAL,
  encodeReceiptToEscPos,
  encodeTestPrintEscPos,
  FEED_3,
  INIT,
  parseEscPosStatusBytes,
  sanitizeEscPosAscii,
} from "../escpos-encoder";

function containsSubarray(haystack: Uint8Array, needle: readonly number[]) {
  outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

function decodeAsciiText(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    if ((b >= 0x20 && b <= 0x7e) || b === 0x0a) {
      out += String.fromCharCode(b);
    }
  }
  return out;
}

describe("sanitizeEscPosAscii", () => {
  it("maps smart punctuation and accents to printable 7-bit ASCII", () => {
    const result = sanitizeEscPosAscii(
      "LUNAS • 2× Kopi — Café “Enak” – ‘Mantap’…\u00a0−Rp 5.000",
    );
    expect(result).toBe(
      `LUNAS - 2x Kopi - Cafe "Enak" - 'Mantap'... -Rp 5.000`,
    );
    for (let i = 0; i < result.length; i += 1) {
      expect(result.charCodeAt(i)).toBeGreaterThanOrEqual(0x20);
      expect(result.charCodeAt(i)).toBeLessThanOrEqual(0x7e);
    }
  });

  it("replaces unsupported Unicode characters with '?' and strips control chars", () => {
    const result = sanitizeEscPosAscii("Halo\t😀\nDunia");
    expect(result).toBe("Halo ?? Dunia");
  });
});

describe("encodeReceiptToEscPos", () => {
  const sampleReceipt = formatThermalReceipt({
    store: {
      name: "Kopi & Co.",
      address: "Jl. Senopati No. 45, Jakarta Selatan",
      phone: "+62 812-3456-7890",
    },
    isSettled: true,
    orderNumber: "ORD-001",
    createdAt: "2026-12-23T09:41:00+07:00",
    orderType: "DINE_IN",
    customerName: "Andita",
    items: [
      {
        qty: 2,
        name: "Kopi Susu Gula Aren",
        variantSummary: "Dingin • Less Sugar",
        lineTotalIdr: 56000,
      },
    ],
    subtotalIdr: 56000,
    discountIdr: 3000,
    appliedCharges: [
      {
        name: "PPN",
        pricingType: "PERCENTAGE",
        rateOrValue: 10,
        amountIdr: 5300,
      },
    ],
    grandTotalIdr: 58300,
    paymentMethod: "CASH",
    cashReceivedIdr: 100000,
    changeDueIdr: 41700,
    language: "ID",
  });

  it("emits INIT header, align/bold sequences, FEED_3 trailer, and no cut by default", () => {
    const bytes = encodeReceiptToEscPos(sampleReceipt);

    expect(Array.from(bytes.slice(0, INIT.length))).toEqual([...INIT]);
    expect(Array.from(bytes.slice(-FEED_3.length))).toEqual([...FEED_3]);
    expect(containsSubarray(bytes, CUT_PARTIAL)).toBe(false);

    expect(containsSubarray(bytes, ALIGN_CENTER)).toBe(true);
    expect(containsSubarray(bytes, ALIGN_LEFT)).toBe(true);
    expect(containsSubarray(bytes, BOLD_ON)).toBe(true);
    expect(containsSubarray(bytes, BOLD_OFF)).toBe(true);

    // Every byte must remain valid 7-bit range (ESC/POS commands + printable ASCII)
    for (const byte of bytes) {
      expect(byte).toBeLessThanOrEqual(0x7f);
    }

    const ascii = decodeAsciiText(bytes);
    expect(ascii).toContain("KOPI & CO.");
    expect(ascii).toContain("LUNAS - Tunai");
    expect(ascii).toContain("Dingin - Less Sugar");
    expect(ascii).toContain("TOTAL");
    expect(ascii).toContain("Rp 58.300");
    // Centered lines must not keep artificial leading space padding
    expect(ascii).not.toContain("           KOPI & CO.");
  });

  it("appends CUT_PARTIAL only when cutReceipt option is enabled", () => {
    const bytes = encodeReceiptToEscPos(sampleReceipt, { cutReceipt: true });
    const tail = Array.from(bytes.slice(-(FEED_3.length + CUT_PARTIAL.length)));
    expect(tail).toEqual([...FEED_3, ...CUT_PARTIAL]);
  });
});

describe("encodeTestPrintEscPos", () => {
  it("encodes 32-char calibration ruler and custom modeLabel", () => {
    const bytes = encodeTestPrintEscPos({
      storeName: "Kopi & Co.",
      address: "Jl. Senopati No. 45",
      phone: "0812-3456-7890",
      printedAt: "2026-12-23T09:41:00+07:00",
      modeLabel: "Web Bluetooth",
      language: "ID",
    });

    expect(Array.from(bytes.slice(0, INIT.length))).toEqual([...INIT]);
    expect(Array.from(bytes.slice(-FEED_3.length))).toEqual([...FEED_3]);
    expect(containsSubarray(bytes, CUT_PARTIAL)).toBe(false);

    const ascii = decodeAsciiText(bytes);
    expect(ascii).toContain(CALIBRATION_RULER_32);
    expect(ascii).toContain("Web Bluetooth");
    expect(ascii).toContain("KOPI & CO.");
  });
});

describe("parseEscPosStatusBytes", () => {
  it("returns unknown when no valid ESC/POS status framing bytes are given", () => {
    expect(parseEscPosStatusBytes({})).toEqual({ known: false, ready: true });
    expect(
      parseEscPosStatusBytes({ printer: 0xff, offline: 0x00, paper: 0xaa }),
    ).toEqual({ known: false, ready: true });
  });

  it("returns ready when valid bytes indicate normal status", () => {
    expect(
      parseEscPosStatusBytes({ printer: 0x12, offline: 0x12, paper: 0x12 }),
    ).toEqual({ known: true, ready: true });
  });

  it("detects cover open, paper out, error, and offline bits", () => {
    expect(parseEscPosStatusBytes({ offline: 0x16 })).toEqual({
      known: true,
      ready: false,
      issue: "cover_open",
    });
    expect(parseEscPosStatusBytes({ paper: 0x72 })).toEqual({
      known: true,
      ready: false,
      issue: "paper_out",
    });
    expect(parseEscPosStatusBytes({ offline: 0x32 })).toEqual({
      known: true,
      ready: false,
      issue: "paper_out",
    });
    expect(parseEscPosStatusBytes({ offline: 0x52 })).toEqual({
      known: true,
      ready: false,
      issue: "printer_error",
    });
    expect(parseEscPosStatusBytes({ printer: 0x1a })).toEqual({
      known: true,
      ready: false,
      issue: "offline",
    });
  });
});
