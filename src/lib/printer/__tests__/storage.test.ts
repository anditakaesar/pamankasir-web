import { describe, expect, it } from "bun:test";
import {
  DEFAULT_PRINTER_PREFS,
  markDefaultPrinter,
  parsePrinterPrefs,
  removeSavedPrinter,
  upsertSavedPrinter,
} from "../storage";
import type { SavedPrinterDevice } from "../types";

const blePrinter: SavedPrinterDevice = {
  id: "ble-1",
  name: "RPP02N",
  addressOrSerial: "66:32:A4:19:0B",
  transport: "web_bluetooth",
  isDefault: true,
  lastConnectedAt: "2026-12-24T12:00:00.000Z",
};

const usbPrinter: SavedPrinterDevice = {
  id: "usb-1",
  name: "MPT-II 58mm",
  addressOrSerial: "0483:5743",
  transport: "web_usb",
  isDefault: false,
  lastConnectedAt: "2026-12-24T11:00:00.000Z",
  usbVendorId: 0x0483,
  usbProductId: 0x5743,
};

describe("printer storage helpers", () => {
  it("falls back safely on null or malformed JSON", () => {
    expect(parsePrinterPrefs(null)).toEqual(DEFAULT_PRINTER_PREFS);
    expect(parsePrinterPrefs("{not-json")).toEqual(DEFAULT_PRINTER_PREFS);
    expect(
      parsePrinterPrefs(
        JSON.stringify({
          savedDevices: [{ bad: true }, blePrinter],
          browserFallbackEnabled: false,
        }),
      ),
    ).toEqual({
      savedDevices: [blePrinter],
      browserFallbackEnabled: false,
    });
  });

  it("upserts a printer and updates default flag consistently", () => {
    const step1 = upsertSavedPrinter([], blePrinter);
    expect(step1).toHaveLength(1);
    expect(step1[0].isDefault).toBe(true);

    const step2 = upsertSavedPrinter(step1, usbPrinter, true);
    expect(step2).toHaveLength(2);
    expect(step2[0].id).toBe("usb-1");
    expect(step2[0].isDefault).toBe(true);
    expect(step2[1].isDefault).toBe(false);

    // Re-upserting existing id moves it to top without duplicating
    const step3 = upsertSavedPrinter(
      step2,
      { ...blePrinter, name: "RPP02N Pro" },
      true,
    );
    expect(step3).toHaveLength(2);
    expect(step3[0].name).toBe("RPP02N Pro");
    expect(step3[0].isDefault).toBe(true);
    expect(step3[1].isDefault).toBe(false);
  });

  it("promotes another device to default when removing the current default", () => {
    const next = removeSavedPrinter([blePrinter, usbPrinter], "ble-1");
    expect(next).toHaveLength(1);
    expect(next[0].id).toBe("usb-1");
    expect(next[0].isDefault).toBe(true);
  });

  it("marks default printer by id when present", () => {
    const next = markDefaultPrinter([blePrinter, usbPrinter], "usb-1");
    expect(next.find((d) => d.id === "ble-1")?.isDefault).toBe(false);
    expect(next.find((d) => d.id === "usb-1")?.isDefault).toBe(true);
    expect(markDefaultPrinter([blePrinter, usbPrinter], "missing")).toEqual([
      blePrinter,
      usbPrinter,
    ]);
  });
});
