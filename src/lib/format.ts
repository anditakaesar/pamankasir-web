import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIdr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatIdrCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe);
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);

  if (abs < 1_000) {
    return `${sign}Rp ${abs}`;
  }

  if (abs < 1_000_000) {
    const thousands = Math.round((abs / 1_000) * 10) / 10;
    if (thousands < 1_000) {
      const formatted = thousands
        .toFixed(1)
        .replace(/\.0$/, "")
        .replace(".", ",");
      return `${sign}Rp ${formatted} rb`;
    }
  }

  const millions = Math.round((abs / 1_000_000) * 100) / 100;
  const formatted = millions
    .toFixed(2)
    .replace(/\.?0+$/, "")
    .replace(".", ",");
  return `${sign}Rp ${formatted} jt`;
}

export function getStoreInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9]/g, ""))
    .filter(Boolean);

  if (words.length === 0) return "PK";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * Generates an RFC 4122 v4 UUID safely across both secure contexts (HTTPS/localhost)
 * and non-secure HTTP LAN origins where `crypto.randomUUID` is unavailable.
 */
export function generateUuidV4(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.getRandomValues === "function"
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
