import {
  DLE_EOT_OFFLINE,
  DLE_EOT_PAPER,
  DLE_EOT_PRINTER,
  INIT,
  parseEscPosStatusBytes,
  type PrinterStatusCheck,
} from "./escpos-encoder";
import type {
  NavigatorWithPrinterApis,
  PrinterTransportSession,
  SavedPrinterDevice,
  USBConnectionEventLike,
  USBDeviceLike,
  USBEndpointLike,
} from "./types";

export const USB_PRINTER_CLASS_CODE = 7;
export const DEFAULT_USB_CHUNK_SIZE = 512;
export const FALLBACK_USB_CHUNK_SIZE = 64;
export const DEFAULT_USB_WAKE_UP_MS = 100;
export const DEFAULT_USB_DRAIN_MS = 200;

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toArrayBufferSlice(chunk: Uint8Array): ArrayBuffer {
  return chunk.slice().buffer;
}

function startsWithInit(bytes: Uint8Array): boolean {
  return (
    bytes.length >= INIT.length && bytes[0] === INIT[0] && bytes[1] === INIT[1]
  );
}

export function isWebUsbSupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const nav = navigator as NavigatorWithPrinterApis;
  return window.isSecureContext && Boolean(nav.usb?.requestDevice);
}

export async function requestUsbPrinter(): Promise<USBDeviceLike> {
  const nav = navigator as NavigatorWithPrinterApis;
  if (!nav.usb?.requestDevice) {
    throw new Error("Browser ini tidak mendukung WebUSB.");
  }
  return await nav.usb.requestDevice({
    filters: [{ classCode: USB_PRINTER_CLASS_CODE }],
  });
}

function makeUsbDeviceId(device: USBDeviceLike): string {
  const serial = device.serialNumber?.trim();
  const vid = device.vendorId.toString(16).padStart(4, "0");
  const pid = device.productId.toString(16).padStart(4, "0");
  return serial ? `usb:${vid}:${pid}:${serial}` : `usb:${vid}:${pid}`;
}

export function toSavedUsbDevice(device: USBDeviceLike): SavedPrinterDevice {
  const name =
    device.productName?.trim() ||
    device.manufacturerName?.trim() ||
    "Printer USB 58mm";
  const vid = device.vendorId.toString(16).padStart(4, "0").toUpperCase();
  const pid = device.productId.toString(16).padStart(4, "0").toUpperCase();
  const addressOrSerial = device.serialNumber?.trim() || `${vid}:${pid}`;

  return {
    id: makeUsbDeviceId(device),
    name,
    addressOrSerial,
    transport: "web_usb",
    isDefault: true,
    lastConnectedAt: new Date().toISOString(),
    usbVendorId: device.vendorId,
    usbProductId: device.productId,
  };
}

export async function findPersistedUsbDevice(target: {
  id?: string;
  addressOrSerial?: string;
  usbVendorId?: number;
  usbProductId?: number;
}): Promise<USBDeviceLike | null> {
  if (!isWebUsbSupported()) return null;
  const nav = navigator as NavigatorWithPrinterApis;
  try {
    const devices = await nav.usb!.getDevices();
    if (target.id) {
      const byId = devices.find((d) => makeUsbDeviceId(d) === target.id);
      if (byId) return byId;
    }
    if (target.usbVendorId !== undefined && target.usbProductId !== undefined) {
      return (
        devices.find(
          (d) =>
            d.vendorId === target.usbVendorId &&
            d.productId === target.usbProductId,
        ) ?? null
      );
    }
    return null;
  } catch {
    return null;
  }
}

function locateUsbEndpoints(device: USBDeviceLike): {
  interfaceNumber: number;
  outEndpoint: USBEndpointLike;
  inEndpoint: USBEndpointLike | null;
} {
  const config = device.configuration;
  if (!config) {
    throw new Error("Konfigurasi perangkat USB printer tidak tersedia.");
  }

  let fallback: {
    interfaceNumber: number;
    outEndpoint: USBEndpointLike;
    inEndpoint: USBEndpointLike | null;
  } | null = null;

  for (const iface of config.interfaces) {
    for (const alt of iface.alternates) {
      const outEp =
        alt.endpoints.find(
          (ep) => ep.direction === "out" && ep.type === "bulk",
        ) ?? null;
      const inEp =
        alt.endpoints.find(
          (ep) => ep.direction === "in" && ep.type === "bulk",
        ) ?? null;

      if (!outEp) continue;

      if (alt.interfaceClass === USB_PRINTER_CLASS_CODE) {
        return {
          interfaceNumber: iface.interfaceNumber,
          outEndpoint: outEp,
          inEndpoint: inEp,
        };
      }

      if (!fallback) {
        fallback = {
          interfaceNumber: iface.interfaceNumber,
          outEndpoint: outEp,
          inEndpoint: inEp,
        };
      }
    }
  }

  if (fallback) return fallback;
  throw new Error("Endpoint bulk-out printer USB tidak ditemukan.");
}

async function writeUsbChunked(
  device: USBDeviceLike,
  endpointNumber: number,
  bytes: Uint8Array,
): Promise<void> {
  let offset = 0;

  if (startsWithInit(bytes)) {
    const initRes = await device.transferOut(
      endpointNumber,
      toArrayBufferSlice(bytes.subarray(0, INIT.length)),
    );
    if (initRes.status !== "ok") {
      throw new Error(`Transfer USB gagal (${initRes.status}).`);
    }
    offset = INIT.length;
    await sleep(DEFAULT_USB_WAKE_UP_MS);
  }

  let activeChunkSize = DEFAULT_USB_CHUNK_SIZE;

  while (offset < bytes.length) {
    const end = Math.min(offset + activeChunkSize, bytes.length);
    const chunk = bytes.subarray(offset, end);

    try {
      const result = await device.transferOut(
        endpointNumber,
        toArrayBufferSlice(chunk),
      );
      if (result.status !== "ok") {
        throw new Error(`Transfer USB gagal (${result.status}).`);
      }
      offset = end;
    } catch (error) {
      if (activeChunkSize > FALLBACK_USB_CHUNK_SIZE) {
        activeChunkSize = FALLBACK_USB_CHUNK_SIZE;
        continue;
      }
      throw error;
    }
  }

  await sleep(DEFAULT_USB_DRAIN_MS);
}

async function queryUsbStatus(
  device: USBDeviceLike,
  outEndpointNumber: number,
  inEndpointNumber: number | null,
  timeoutMs = 350,
): Promise<PrinterStatusCheck> {
  if (inEndpointNumber === null) {
    return { known: false, ready: true };
  }

  const readOne = async (
    command: readonly number[],
  ): Promise<number | undefined> => {
    try {
      await device.transferOut(
        outEndpointNumber,
        toArrayBufferSlice(Uint8Array.from(command)),
      );
      const res = await Promise.race([
        device.transferIn(inEndpointNumber, 1),
        sleep(timeoutMs).then(() => null),
      ]);
      if (
        !res ||
        res.status !== "ok" ||
        !res.data ||
        res.data.byteLength === 0
      ) {
        return undefined;
      }
      return res.data.getUint8(0);
    } catch {
      return undefined;
    }
  };

  const printer = await readOne(DLE_EOT_PRINTER);
  const offline = await readOne(DLE_EOT_OFFLINE);
  const paper = await readOne(DLE_EOT_PAPER);
  return parseEscPosStatusBytes({ printer, offline, paper });
}

export async function connectUsbDevice(
  device: USBDeviceLike,
  onDisconnected?: () => void,
): Promise<PrinterTransportSession> {
  if (!device.opened) {
    await device.open();
  }
  if (!device.configuration) {
    const configVal = device.configurations[0]?.configurationValue ?? 1;
    await device.selectConfiguration(configVal);
  }

  const { interfaceNumber, outEndpoint, inEndpoint } =
    locateUsbEndpoints(device);
  await device.claimInterface(interfaceNumber);

  const savedDevice = toSavedUsbDevice(device);
  const nav = navigator as NavigatorWithPrinterApis;

  const handleUsbDisconnect = (event: USBConnectionEventLike) => {
    if (event.device === device) {
      onDisconnected?.();
    }
  };
  nav.usb?.addEventListener("disconnect", handleUsbDisconnect);

  return {
    device: savedDevice,
    transport: "web_usb",
    queryStatus: (timeoutMs = 350) =>
      queryUsbStatus(
        device,
        outEndpoint.endpointNumber,
        inEndpoint?.endpointNumber ?? null,
        timeoutMs,
      ),
    write: (bytes: Uint8Array) =>
      writeUsbChunked(device, outEndpoint.endpointNumber, bytes),
    disconnect: async () => {
      nav.usb?.removeEventListener("disconnect", handleUsbDisconnect);
      try {
        await device.releaseInterface(interfaceNumber);
      } catch {
        // Ignore if already released/unplugged.
      }
      try {
        if (device.opened) {
          await device.close();
        }
      } catch {
        // Ignore if device already detached.
      }
    },
  };
}
