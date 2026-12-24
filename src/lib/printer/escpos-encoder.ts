import type {
  ReceiptTextLine,
  ThermalReceiptBlock,
} from "@/lib/pos/receipt-formatter";
import type { AppLanguage } from "@/lib/pos/types";
import { formatTestPrintReceipt } from "@/lib/settings/test-print";

export const ESC = 0x1b;
export const GS = 0x1d;
export const DLE = 0x10;
export const LF = 0x0a;

export const INIT: readonly number[] = [ESC, 0x40];
export const ALIGN_LEFT: readonly number[] = [ESC, 0x61, 0x00];
export const ALIGN_CENTER: readonly number[] = [ESC, 0x61, 0x01];
export const BOLD_ON: readonly number[] = [ESC, 0x45, 0x01];
export const BOLD_OFF: readonly number[] = [ESC, 0x45, 0x00];
export const FEED_3: readonly number[] = [ESC, 0x64, 0x03];
export const CUT_PARTIAL: readonly number[] = [GS, 0x56, 0x42, 0x00];

export const DLE_EOT_PRINTER: readonly number[] = [DLE, 0x04, 0x01];
export const DLE_EOT_OFFLINE: readonly number[] = [DLE, 0x04, 0x02];
export const DLE_EOT_PAPER: readonly number[] = [DLE, 0x04, 0x04];

export interface EscPosEncodeOptions {
  cutReceipt?: boolean;
}

export interface TestPrintEscPosInput extends EscPosEncodeOptions {
  storeName: string;
  address?: string;
  phone?: string;
  printedAt?: Date | string;
  language?: AppLanguage;
  modeLabel?: string;
}

export type PrinterStatusIssue =
  "cover_open" | "paper_out" | "offline" | "printer_error";

export interface PrinterStatusCheck {
  known: boolean;
  ready: boolean;
  issue?: PrinterStatusIssue;
}

/**
 * Normalizes receipt text to strict printable 7-bit ASCII (0x20..0x7E) so
 * budget 58mm thermal printers never emit garbled characters.
 */
export function sanitizeEscPosAscii(text: string): string {
  const mapped = text
    .replaceAll("\u00a0", " ")
    .replaceAll("•", "-")
    .replaceAll("·", "-")
    .replaceAll("×", "x")
    .replaceAll("—", "-")
    .replaceAll("–", "-")
    .replaceAll("−", "-")
    .replaceAll("‘", "'")
    .replaceAll("’", "'")
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replaceAll("…", "...")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  let out = "";
  for (let i = 0; i < mapped.length; i += 1) {
    const code = mapped.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      out += mapped[i];
    } else if (code === LF || code === 0x0d || code === 0x09) {
      out += " ";
    } else {
      out += "?";
    }
  }
  return out;
}

function toAsciiBytes(text: string): number[] {
  const clean = sanitizeEscPosAscii(text);
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 1) {
    bytes.push(clean.charCodeAt(i) & 0x7f);
  }
  return bytes;
}

function encodeLine(
  text: string,
  options: { align?: "left" | "center"; bold?: boolean } = {},
): number[] {
  const align = options.align ?? "left";
  const bold = options.bold ?? false;
  const normalized = align === "center" ? text.trim() : text;
  const bytes: number[] = [];

  bytes.push(...(align === "center" ? ALIGN_CENTER : ALIGN_LEFT));
  if (bold) {
    bytes.push(...BOLD_ON);
  }
  bytes.push(...toAsciiBytes(normalized));
  bytes.push(LF);
  if (bold) {
    bytes.push(...BOLD_OFF);
  }
  return bytes;
}

function isDividerLine(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return /^[=-]+$/.test(trimmed);
}

function encodeLines(
  lines: ReceiptTextLine[],
  defaultAlign: "left" | "center",
): number[] {
  const bytes: number[] = [];
  for (const line of lines) {
    const align =
      defaultAlign === "center" && isDividerLine(line.text)
        ? "left"
        : defaultAlign;
    bytes.push(
      ...encodeLine(line.text, {
        align,
        bold: line.tone === "bold",
      }),
    );
  }
  return bytes;
}

export function encodeReceiptToEscPos(
  receipt: ThermalReceiptBlock,
  options: EscPosEncodeOptions = {},
): Uint8Array {
  const bytes: number[] = [];
  bytes.push(...INIT);
  bytes.push(...encodeLines(receipt.headerLines, "center"));
  bytes.push(...encodeLines(receipt.statusLines, "center"));
  bytes.push(...encodeLines(receipt.metaLines, "left"));
  bytes.push(...encodeLines(receipt.itemLines, "left"));
  bytes.push(...encodeLines(receipt.totalLines, "left"));
  bytes.push(...encodeLines(receipt.footerLines, "center"));
  bytes.push(...ALIGN_LEFT);
  bytes.push(...FEED_3);
  if (options.cutReceipt) {
    bytes.push(...CUT_PARTIAL);
  }
  return Uint8Array.from(bytes);
}

export function encodeTestPrintEscPos(input: TestPrintEscPosInput): Uint8Array {
  const testReceipt = formatTestPrintReceipt({
    storeName: input.storeName,
    address: input.address,
    phone: input.phone,
    printedAt: input.printedAt ?? new Date().toISOString(),
    language: input.language,
    modeLabel: input.modeLabel ?? "ESC/POS 58mm",
  });

  const bytes: number[] = [];
  bytes.push(...INIT);

  // Header & footer lines are intentionally centered in formatTestPrintReceipt,
  // while dividers and 32-column key/value lines stay left-aligned.
  for (const line of testReceipt.lines) {
    const trimmed = line.text.trim();
    const shouldCenter =
      !isDividerLine(line.text) &&
      line.text.length > 0 &&
      line.text.startsWith(" ") &&
      line.text.endsWith(" ") &&
      trimmed.length > 0;

    bytes.push(
      ...encodeLine(line.text, {
        align: shouldCenter ? "center" : "left",
        bold: line.tone === "bold",
      }),
    );
  }

  bytes.push(...ALIGN_LEFT);
  bytes.push(...FEED_3);
  if (input.cutReceipt) {
    bytes.push(...CUT_PARTIAL);
  }
  return Uint8Array.from(bytes);
}

/**
 * Validates standard ESC/POS DLE EOT fixed framing bits (0b0xx1xx10).
 * Protects against stray or garbled bytes triggering false printer errors.
 */
function isValidEscPosStatusByte(value: number | undefined): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 0xff &&
    (value & 0x93) === 0x12
  );
}

export function parseEscPosStatusBytes(input: {
  printer?: number;
  offline?: number;
  paper?: number;
}): PrinterStatusCheck {
  const validPrinter = isValidEscPosStatusByte(input.printer)
    ? input.printer
    : undefined;
  const validOffline = isValidEscPosStatusByte(input.offline)
    ? input.offline
    : undefined;
  const validPaper = isValidEscPosStatusByte(input.paper)
    ? input.paper
    : undefined;

  if (
    validPrinter === undefined &&
    validOffline === undefined &&
    validPaper === undefined
  ) {
    return { known: false, ready: true };
  }

  if (validOffline !== undefined && (validOffline & 0x04) !== 0) {
    return { known: true, ready: false, issue: "cover_open" };
  }
  if (
    (validPaper !== undefined && (validPaper & 0x60) !== 0) ||
    (validOffline !== undefined && (validOffline & 0x20) !== 0)
  ) {
    return { known: true, ready: false, issue: "paper_out" };
  }
  if (validOffline !== undefined && (validOffline & 0x40) !== 0) {
    return { known: true, ready: false, issue: "printer_error" };
  }
  if (validPrinter !== undefined && (validPrinter & 0x08) !== 0) {
    return { known: true, ready: false, issue: "offline" };
  }

  return { known: true, ready: true };
}
