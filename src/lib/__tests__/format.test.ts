import { describe, expect, it } from "bun:test";
import { formatIdr, formatIdrCompact } from "@/lib/format";

describe("formatIdrCompact", () => {
  it("formats zero and amounts under 1.000", () => {
    expect(formatIdrCompact(0)).toBe("Rp 0");
    expect(formatIdrCompact(500)).toBe("Rp 500");
    expect(formatIdrCompact(999)).toBe("Rp 999");
  });

  it("formats thousands with rb suffix and strips trailing ,0", () => {
    expect(formatIdrCompact(1_000)).toBe("Rp 1 rb");
    expect(formatIdrCompact(12_500)).toBe("Rp 12,5 rb");
    expect(formatIdrCompact(102_000)).toBe("Rp 102 rb");
  });

  it("promotes rounding boundary at 999.950 to jt", () => {
    expect(formatIdrCompact(999_950)).toBe("Rp 1 jt");
  });

  it("formats millions with jt suffix up to 2 decimals", () => {
    expect(formatIdrCompact(1_000_000)).toBe("Rp 1 jt");
    expect(formatIdrCompact(1_500_000)).toBe("Rp 1,5 jt");
    expect(formatIdrCompact(1_840_000)).toBe("Rp 1,84 jt");
    expect(formatIdrCompact(1_845_000)).toBe("Rp 1,85 jt");
  });

  it("handles negative amounts cleanly", () => {
    expect(formatIdrCompact(-500)).toBe("-Rp 500");
    expect(formatIdrCompact(-12_500)).toBe("-Rp 12,5 rb");
    expect(formatIdrCompact(-1_840_000)).toBe("-Rp 1,84 jt");
  });

  it("handles non-finite values safely", () => {
    expect(formatIdr(Number.NaN)).toBe("Rp 0");
    expect(formatIdr(Number.POSITIVE_INFINITY)).toBe("Rp 0");
    expect(formatIdrCompact(Number.NaN)).toBe("Rp 0");
  });
});
