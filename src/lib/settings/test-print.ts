import {
  centerLine,
  RECEIPT_COLS,
  repeatChar,
  twoColLine,
  wrapLines,
  type ReceiptTextLine,
} from "@/lib/pos/receipt-formatter";
import type { AppLanguage } from "@/lib/pos/types";
import { formatWibReceiptDateTime } from "@/lib/pos/wib-date";

export const CALIBRATION_RULER_32 = "12345678901234567890123456789012";

export interface TestPrintInput {
  storeName: string;
  address?: string;
  phone?: string;
  printedAt: Date | string;
  language?: AppLanguage;
  modeLabel?: string;
}

export interface TestPrintReceipt {
  lines: ReceiptTextLine[];
  plainText: string;
}

export function formatTestPrintReceipt(
  input: TestPrintInput,
): TestPrintReceipt {
  const isEn = input.language === "EN";
  const dividerEq = repeatChar("=", RECEIPT_COLS);
  const dividerDash = repeatChar("-", RECEIPT_COLS);

  const lines: ReceiptTextLine[] = [];

  const title = (input.storeName.trim() || "PAMAN KASIR").toUpperCase();
  for (const row of wrapLines(title, RECEIPT_COLS)) {
    lines.push({ text: centerLine(row, RECEIPT_COLS), tone: "bold" });
  }
  if (input.address?.trim()) {
    for (const row of wrapLines(input.address, RECEIPT_COLS)) {
      lines.push({ text: centerLine(row, RECEIPT_COLS), tone: "muted" });
    }
  }
  if (input.phone?.trim()) {
    for (const row of wrapLines(input.phone, RECEIPT_COLS)) {
      lines.push({ text: centerLine(row, RECEIPT_COLS), tone: "muted" });
    }
  }

  lines.push(
    { text: dividerEq, tone: "normal" },
    {
      text: centerLine(
        isEn ? "*** 58MM TEST PRINT ***" : "*** UJI CETAK 58MM ***",
        RECEIPT_COLS,
      ),
      tone: "bold",
    },
    { text: dividerDash, tone: "normal" },
    {
      text: twoColLine(
        isEn ? "Paper" : "Kertas",
        isEn ? "58mm (32 cols)" : "58mm (32 kolom)",
      ),
      tone: "normal",
    },
    {
      text: twoColLine(
        isEn ? "Time" : "Waktu",
        formatWibReceiptDateTime(input.printedAt),
      ),
      tone: "normal",
    },
    {
      text: twoColLine(
        "Mode",
        input.modeLabel ?? (isEn ? "Browser Print" : "Cetak Browser"),
      ),
      tone: "normal",
    },
    { text: dividerDash, tone: "normal" },
    {
      text: isEn ? "32-char calibration:" : "Kalibrasi 32 karakter:",
      tone: "muted",
    },
    { text: CALIBRATION_RULER_32, tone: "bold" },
    { text: dividerEq, tone: "normal" },
    {
      text: isEn ? "Left/right align test:" : "Uji rata kiri & kanan:",
      tone: "muted",
    },
    { text: twoColLine("2x Kopi Susu", "Rp 56.000"), tone: "normal" },
    { text: twoColLine("TOTAL", "Rp 56.000"), tone: "bold" },
    { text: dividerDash, tone: "normal" },
    {
      text: centerLine(
        isEn ? "If aligned, ready to use" : "Jika lurus, siap digunakan",
        RECEIPT_COLS,
      ),
      tone: "muted",
    },
    { text: centerLine("by PamanKasir", RECEIPT_COLS), tone: "muted" },
  );

  return {
    lines,
    plainText: lines.map((l) => l.text).join("\n"),
  };
}
