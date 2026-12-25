import type { AppLanguage, OrderDatePreset } from "./types";

export const WIB_TIMEZONE = "Asia/Jakarta";
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(value: Date | string): Date | null {
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Returns YYYY-MM-DD for the given instant in Asia/Jakarta (WIB, UTC+7).
 */
export function getWibDateParts(date: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function wibMidnightUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - WIB_OFFSET_MS);
}

/**
 * Computes exact [startUtc, endUtc) boundaries in Asia/Jakarta (UTC+7).
 * Uses full calendar-day windows so same-day orders created at any WIB hour
 * stay inside today's business day regardless of server timezone.
 */
export function getWibDateRange(
  preset: OrderDatePreset,
  now: Date = new Date(),
): { startUtc: Date; endUtc: Date } {
  const { year, month, day } = getWibDateParts(now);
  const todayStartMs = wibMidnightUtc(year, month, day).getTime();
  const tomorrowStartMs = todayStartMs + DAY_MS;

  switch (preset) {
    case "today":
      return {
        startUtc: new Date(todayStartMs),
        endUtc: new Date(tomorrowStartMs),
      };
    case "yesterday":
      return {
        startUtc: new Date(todayStartMs - DAY_MS),
        endUtc: new Date(todayStartMs),
      };
    case "last7days":
      return {
        startUtc: new Date(todayStartMs - 6 * DAY_MS),
        endUtc: new Date(tomorrowStartMs),
      };
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function getWibDateTimeParts(date: Date): {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
} {
  const shifted = new Date(date.getTime() + WIB_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}

const ID_SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const EN_SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Formats timestamp as "09:30" in WIB.
 */
export function formatWibTime(value: Date | string): string {
  const date = toDate(value);
  if (!date) return "-";
  const { hours, minutes } = getWibDateTimeParts(date);
  return `${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Formats timestamp as "2026-12-23 09:30" in WIB (used in WhatsApp summaries).
 */
export function formatWibIsoMinutes(value: Date | string): string {
  const date = toDate(value);
  if (!date) return "-";
  const { year, month, day, hours, minutes } = getWibDateTimeParts(date);
  return `${year}-${pad2(month)}-${pad2(day)} ${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Formats timestamp as "23/12/2026 09:30" in WIB (compact for 32-col thermal receipts).
 */
export function formatWibReceiptDateTime(value: Date | string): string {
  const date = toDate(value);
  if (!date) return "-";
  const { year, month, day, hours, minutes } = getWibDateTimeParts(date);
  return `${pad2(day)}/${pad2(month)}/${year} ${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * Formats timestamp as "23 Des 2026 • 09:30 WIB" for Order History headers.
 */
export function formatWibDisplayDateTime(
  value: Date | string,
  language: AppLanguage = "ID",
): string {
  const date = toDate(value);
  if (!date) return "-";
  const { year, month, day, hours, minutes } = getWibDateTimeParts(date);
  const months = language === "EN" ? EN_SHORT_MONTHS : ID_SHORT_MONTHS;
  const monthLabel = months[month - 1] ?? pad2(month);
  return `${day} ${monthLabel} ${year} • ${pad2(hours)}:${pad2(minutes)} WIB`;
}
