import {
  centerLine,
  RECEIPT_COLS,
  repeatChar,
  twoColLine,
  wrapLines,
  type ReceiptTextLine,
} from "@/lib/pos/receipt-formatter";
import { formatWibReceiptDateTime } from "@/lib/pos/wib-date";

export const CALIBRATION_RULER_32 = "12345678901234567890123456789012";

export interface TestPrintInput {
  storeName: string;
  address?: string;
  phone?: string;
  printedAt: Date | string;
}

export interface TestPrintReceipt {
  lines: ReceiptTextLine[];
  plainText: string;
}

export function formatTestPrintReceipt(
  input: TestPrintInput,
): TestPrintReceipt {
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
    { text: centerLine("*** UJI CETAK 58MM ***", RECEIPT_COLS), tone: "bold" },
    { text: dividerDash, tone: "normal" },
    { text: twoColLine("Kertas", "58mm (32 kolom)"), tone: "normal" },
    {
      text: twoColLine("Waktu", formatWibReceiptDateTime(input.printedAt)),
      tone: "normal",
    },
    { text: twoColLine("Mode", "Cetak Browser"), tone: "normal" },
    { text: dividerDash, tone: "normal" },
    { text: "Kalibrasi 32 karakter:", tone: "muted" },
    { text: CALIBRATION_RULER_32, tone: "bold" },
    { text: dividerEq, tone: "normal" },
    { text: "Uji rata kiri & kanan:", tone: "muted" },
    { text: twoColLine("2x Kopi Susu", "Rp 56.000"), tone: "normal" },
    { text: twoColLine("TOTAL", "Rp 56.000"), tone: "bold" },
    { text: dividerDash, tone: "normal" },
    {
      text: centerLine("Jika lurus, siap digunakan", RECEIPT_COLS),
      tone: "muted",
    },
    { text: centerLine("by PamanKasir", RECEIPT_COLS), tone: "muted" },
  );

  return {
    lines,
    plainText: lines.map((l) => l.text).join("\n"),
  };
}
