import { describe, expect, test } from "bun:test";
import {
  formatWibDisplayDateTime,
  formatWibIsoMinutes,
  formatWibReceiptDateTime,
  formatWibTime,
  getWibDateParts,
  getWibDateRange,
} from "../wib-date";

describe("wib-date", () => {
  test("rolls over at WIB midnight even when UTC is still previous day", () => {
    // 2026-12-23T17:30:00Z == 2026-12-24 00:30 WIB
    const afterWibMidnight = new Date("2026-12-23T17:30:00.000Z");
    expect(getWibDateParts(afterWibMidnight)).toEqual({
      year: 2026,
      month: 12,
      day: 24,
    });

    const { startUtc, endUtc } = getWibDateRange("today", afterWibMidnight);
    expect(startUtc.toISOString()).toBe("2026-12-23T17:00:00.000Z");
    expect(endUtc.toISOString()).toBe("2026-12-24T17:00:00.000Z");

    // 2026-12-23T16:59:59Z == 2026-12-23 23:59:59 WIB
    const beforeWibMidnight = new Date("2026-12-23T16:59:59.000Z");
    expect(getWibDateParts(beforeWibMidnight)).toEqual({
      year: 2026,
      month: 12,
      day: 23,
    });
  });

  test("computes yesterday and last7days ranges cleanly", () => {
    // 2026-12-24 10:00 WIB
    const now = new Date("2026-12-24T03:00:00.000Z");

    const yesterday = getWibDateRange("yesterday", now);
    expect(yesterday.startUtc.toISOString()).toBe("2026-12-22T17:00:00.000Z");
    expect(yesterday.endUtc.toISOString()).toBe("2026-12-23T17:00:00.000Z");

    const last7 = getWibDateRange("last7days", now);
    expect(last7.startUtc.toISOString()).toBe("2026-12-17T17:00:00.000Z");
    expect(last7.endUtc.toISOString()).toBe("2026-12-24T17:00:00.000Z");
  });

  test("includes later same-day WIB timestamps in today range", () => {
    // Morning at 10:05 WIB
    const morning = new Date("2026-12-24T03:05:00.000Z");
    // Seed order at 14:10 WIB same day
    const afternoon = new Date("2026-12-24T07:10:00.000Z");
    const { startUtc, endUtc } = getWibDateRange("today", morning);
    expect(afternoon.getTime()).toBeGreaterThanOrEqual(startUtc.getTime());
    expect(afternoon.getTime()).toBeLessThan(endUtc.getTime());
  });

  test("formats time, iso minutes, receipt datetime, and display datetime in WIB", () => {
    const sample = new Date("2026-12-23T02:30:00.000Z"); // 23 Dec 2026 09:30 WIB
    expect(formatWibTime(sample)).toBe("09:30");
    expect(formatWibIsoMinutes(sample)).toBe("2026-12-23 09:30");
    expect(formatWibReceiptDateTime(sample)).toBe("23/12/2026 09:30");
    expect(formatWibDisplayDateTime(sample)).toBe("23 Des 2026 • 09:30 WIB");
    expect(formatWibDisplayDateTime(sample, "EN")).toBe(
      "23 Dec 2026 • 09:30 WIB",
    );
  });

  test("returns fallback for invalid date strings", () => {
    expect(formatWibTime("invalid")).toBe("-");
    expect(formatWibIsoMinutes("invalid")).toBe("-");
    expect(formatWibReceiptDateTime("invalid")).toBe("-");
    expect(formatWibDisplayDateTime("invalid")).toBe("-");
  });
});
