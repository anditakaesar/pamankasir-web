import type { PrinterPrefs, SavedPrinterDevice } from "./types";

const STORAGE_PREFIX = "paman-kasir:printer:";

export const DEFAULT_PRINTER_PREFS: PrinterPrefs = {
  savedDevices: [],
  browserFallbackEnabled: true,
};

export function getPrinterStorageKey(storeId: string): string {
  return `${STORAGE_PREFIX}${storeId}`;
}

function isSavedPrinterDevice(value: unknown): value is SavedPrinterDevice {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    record.id.length > 0 &&
    typeof record.name === "string" &&
    typeof record.addressOrSerial === "string" &&
    (record.transport === "web_bluetooth" || record.transport === "web_usb") &&
    typeof record.isDefault === "boolean" &&
    typeof record.lastConnectedAt === "string"
  );
}

export function parsePrinterPrefs(raw: string | null): PrinterPrefs {
  if (!raw) return DEFAULT_PRINTER_PREFS;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawDevices = Array.isArray(parsed.savedDevices)
      ? parsed.savedDevices.filter(isSavedPrinterDevice)
      : [];
    const browserFallbackEnabled =
      typeof parsed.browserFallbackEnabled === "boolean"
        ? parsed.browserFallbackEnabled
        : true;
    return {
      savedDevices: rawDevices,
      browserFallbackEnabled,
    };
  } catch {
    return DEFAULT_PRINTER_PREFS;
  }
}

export function loadPrinterPrefs(storeId: string): PrinterPrefs {
  if (typeof window === "undefined") return DEFAULT_PRINTER_PREFS;
  try {
    return parsePrinterPrefs(
      window.localStorage.getItem(getPrinterStorageKey(storeId)),
    );
  } catch {
    return DEFAULT_PRINTER_PREFS;
  }
}

export function savePrinterPrefs(storeId: string, prefs: PrinterPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      getPrinterStorageKey(storeId),
      JSON.stringify(prefs),
    );
  } catch {
    // Ignore quota or storage restriction errors silently.
  }
}

export function upsertSavedPrinter(
  devices: SavedPrinterDevice[],
  incoming: SavedPrinterDevice,
  setAsDefault = true,
): SavedPrinterDevice[] {
  const withoutExisting = devices.filter((d) => d.id !== incoming.id);
  const normalizedIncoming: SavedPrinterDevice = {
    ...incoming,
    isDefault: setAsDefault ? true : incoming.isDefault,
  };
  const updatedRest = setAsDefault
    ? withoutExisting.map((d) => ({ ...d, isDefault: false }))
    : withoutExisting;

  return [normalizedIncoming, ...updatedRest];
}

export function removeSavedPrinter(
  devices: SavedPrinterDevice[],
  deviceId: string,
): SavedPrinterDevice[] {
  const target = devices.find((d) => d.id === deviceId);
  const remaining = devices.filter((d) => d.id !== deviceId);
  if (!target?.isDefault || remaining.length === 0) {
    return remaining;
  }
  return remaining.map((d, idx) => ({ ...d, isDefault: idx === 0 }));
}

export function markDefaultPrinter(
  devices: SavedPrinterDevice[],
  deviceId: string,
): SavedPrinterDevice[] {
  if (!devices.some((d) => d.id === deviceId)) return devices;
  return devices.map((d) => ({
    ...d,
    isDefault: d.id === deviceId,
  }));
}
