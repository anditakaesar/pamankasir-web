import {
  DLE_EOT_OFFLINE,
  DLE_EOT_PAPER,
  DLE_EOT_PRINTER,
  INIT,
  parseEscPosStatusBytes,
  type PrinterStatusCheck,
} from "./escpos-encoder";
import type {
  BluetoothDeviceLike,
  BluetoothRemoteGATTCharacteristicLike,
  BluetoothRemoteGATTServiceLike,
  NavigatorWithPrinterApis,
  PrinterTransportSession,
  SavedPrinterDevice,
} from "./types";

export const KNOWN_THERMAL_SERVICE_UUIDS: string[] = [
  "000018f0-0000-1000-8000-00805f9b34fb", // ESC/POS standard BLE service
  "0000ffe0-0000-1000-8000-00805f9b34fb", // HM-10 / RPP02N clones
  "49535343-fe7d-4ae5-8fa9-9fafd205e455", // ISSC transparent UART
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2", // Common 58mm thermal BLE printers
  "0000ff00-0000-1000-8000-00805f9b34fb", // Generic BLE serial thermal service
];

export const DEFAULT_BLE_CHUNK_SIZE = 64;
export const FALLBACK_BLE_CHUNK_SIZE = 20;
export const DEFAULT_BLE_ACK_DELAY_MS = 20;
export const DEFAULT_BLE_NO_ACK_DELAY_MS = 30;
export const DEFAULT_BLE_WAKE_UP_MS = 100;
export const DEFAULT_BLE_DRAIN_MS = 250;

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

function shouldPreferWriteWithResponse(
  characteristic: BluetoothRemoteGATTCharacteristicLike,
): boolean {
  if (
    characteristic.properties.write &&
    typeof characteristic.writeValueWithResponse === "function"
  ) {
    return true;
  }
  return false;
}

async function writeSingleChunk(
  characteristic: BluetoothRemoteGATTCharacteristicLike,
  chunk: Uint8Array,
): Promise<"with_response" | "without_response"> {
  const payload = toArrayBufferSlice(chunk);
  if (shouldPreferWriteWithResponse(characteristic)) {
    await characteristic.writeValueWithResponse!(payload);
    return "with_response";
  }
  if (
    characteristic.properties.writeWithoutResponse &&
    typeof characteristic.writeValueWithoutResponse === "function"
  ) {
    await characteristic.writeValueWithoutResponse(payload);
    return "without_response";
  }
  if (typeof characteristic.writeValue === "function") {
    await characteristic.writeValue(payload);
    return "with_response";
  }
  throw new Error("Karakteristik GATT printer tidak mendukung penulisan data.");
}

export interface WriteChunkedOptions {
  chunkSize?: number;
  delayMs?: number;
  wakeUpMs?: number;
  drainMs?: number;
}

function isLikelyMtuOrLengthError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /length|exceed|mtu|invalid|range|size|value.*long|gatt operation failed/i.test(
    error.message,
  );
}

export async function writeChunked(
  characteristic: BluetoothRemoteGATTCharacteristicLike,
  bytes: Uint8Array,
  options: WriteChunkedOptions = {},
): Promise<void> {
  const hasAck = shouldPreferWriteWithResponse(characteristic);
  const initialChunkSize = options.chunkSize ?? DEFAULT_BLE_CHUNK_SIZE;
  const delayMs =
    options.delayMs ??
    (hasAck ? DEFAULT_BLE_ACK_DELAY_MS : DEFAULT_BLE_NO_ACK_DELAY_MS);
  const wakeUpMs = options.wakeUpMs ?? DEFAULT_BLE_WAKE_UP_MS;
  const drainMs = options.drainMs ?? DEFAULT_BLE_DRAIN_MS;

  let offset = 0;
  // Wake idle printers with ESC @ before pushing the receipt body.
  if (startsWithInit(bytes)) {
    await writeSingleChunk(characteristic, bytes.subarray(0, INIT.length));
    offset = INIT.length;
    await sleep(wakeUpMs);
  }

  let activeChunkSize = Math.max(1, initialChunkSize);

  while (offset < bytes.length) {
    const end = Math.min(offset + activeChunkSize, bytes.length);
    const chunk = bytes.subarray(offset, end);

    try {
      await writeSingleChunk(characteristic, chunk);
      offset = end;
      if (offset < bytes.length) {
        await sleep(delayMs);
      }
    } catch (error) {
      if (
        activeChunkSize > FALLBACK_BLE_CHUNK_SIZE &&
        isLikelyMtuOrLengthError(error)
      ) {
        activeChunkSize = FALLBACK_BLE_CHUNK_SIZE;
        continue;
      }
      throw error;
    }
  }

  // Allow the local BLE stack to finish flushing trailing packets.
  await sleep(drainMs);
}

async function queryBluetoothStatus(
  writeChar: BluetoothRemoteGATTCharacteristicLike,
  notifyChar: BluetoothRemoteGATTCharacteristicLike | null,
  timeoutMs = 350,
): Promise<PrinterStatusCheck> {
  if (
    !notifyChar ||
    typeof notifyChar.startNotifications !== "function" ||
    typeof notifyChar.stopNotifications !== "function"
  ) {
    return { known: false, ready: true };
  }

  const requestStatusByte = async (
    command: readonly number[],
  ): Promise<number | undefined> => {
    return await new Promise<number | undefined>((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          notifyChar.removeEventListener("characteristicvaluechanged", onData);
          resolve(undefined);
        }
      }, timeoutMs);

      const onData = (event: Event) => {
        const target =
          event.target as BluetoothRemoteGATTCharacteristicLike | null;
        const dv = target?.value;
        if (!dv || dv.byteLength === 0 || settled) return;
        settled = true;
        clearTimeout(timer);
        notifyChar.removeEventListener("characteristicvaluechanged", onData);
        resolve(dv.getUint8(0));
      };

      notifyChar.addEventListener("characteristicvaluechanged", onData);
      writeSingleChunk(writeChar, Uint8Array.from(command)).catch(() => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          notifyChar.removeEventListener("characteristicvaluechanged", onData);
          resolve(undefined);
        }
      });
    });
  };

  try {
    await notifyChar.startNotifications();
    const printer = await requestStatusByte(DLE_EOT_PRINTER);
    const offline = await requestStatusByte(DLE_EOT_OFFLINE);
    const paper = await requestStatusByte(DLE_EOT_PAPER);
    return parseEscPosStatusBytes({ printer, offline, paper });
  } catch {
    return { known: false, ready: true };
  } finally {
    try {
      await notifyChar.stopNotifications();
    } catch {
      // Ignore cleanup failures if peripheral disconnected or rejects unsubscribe.
    }
  }
}

export function isWebBluetoothSupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  const nav = navigator as NavigatorWithPrinterApis;
  return window.isSecureContext && Boolean(nav.bluetooth?.requestDevice);
}

export function isWebBluetoothGetDevicesSupported(): boolean {
  if (!isWebBluetoothSupported()) return false;
  const nav = navigator as NavigatorWithPrinterApis;
  return typeof nav.bluetooth?.getDevices === "function";
}

export async function requestBluetoothPrinter(): Promise<BluetoothDeviceLike> {
  const nav = navigator as NavigatorWithPrinterApis;
  if (!nav.bluetooth?.requestDevice) {
    throw new Error("Browser ini tidak mendukung Web Bluetooth.");
  }
  return await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: KNOWN_THERMAL_SERVICE_UUIDS,
  });
}

export async function findPersistedBluetoothDevice(
  deviceId: string,
): Promise<BluetoothDeviceLike | null> {
  if (!isWebBluetoothGetDevicesSupported()) return null;
  const nav = navigator as NavigatorWithPrinterApis;
  try {
    const devices = await nav.bluetooth!.getDevices!();
    return devices.find((d) => d.id === deviceId) ?? null;
  } catch {
    return null;
  }
}

function findBestCharacteristics(
  chars: BluetoothRemoteGATTCharacteristicLike[],
): {
  writeChar: BluetoothRemoteGATTCharacteristicLike | null;
  notifyChar: BluetoothRemoteGATTCharacteristicLike | null;
} {
  let writeChar: BluetoothRemoteGATTCharacteristicLike | null = null;
  let notifyChar: BluetoothRemoteGATTCharacteristicLike | null = null;

  for (const ch of chars) {
    if (
      ch.properties.write &&
      typeof ch.writeValueWithResponse === "function"
    ) {
      writeChar = ch;
      break;
    }
  }

  if (!writeChar) {
    for (const ch of chars) {
      if (
        ch.properties.writeWithoutResponse ||
        typeof ch.writeValueWithoutResponse === "function" ||
        typeof ch.writeValue === "function"
      ) {
        writeChar = ch;
        break;
      }
    }
  }

  for (const ch of chars) {
    if (ch.properties.notify || ch.properties.indicate) {
      notifyChar = ch;
      break;
    }
  }

  return { writeChar, notifyChar };
}

async function resolveWritableCharacteristics(
  server: NonNullable<BluetoothDeviceLike["gatt"]> extends infer S
    ? S extends { connect: () => Promise<infer R> }
      ? R
      : never
    : never,
): Promise<{
  writeChar: BluetoothRemoteGATTCharacteristicLike;
  notifyChar: BluetoothRemoteGATTCharacteristicLike | null;
}> {
  const candidateServices: BluetoothRemoteGATTServiceLike[] = [];

  for (const uuid of KNOWN_THERMAL_SERVICE_UUIDS) {
    try {
      const svc = await server.getPrimaryService(uuid);
      candidateServices.push(svc);
    } catch {
      // Service not advertised on this printer — keep checking.
    }
  }

  if (
    candidateServices.length === 0 &&
    typeof server.getPrimaryServices === "function"
  ) {
    try {
      const all = await server.getPrimaryServices();
      candidateServices.push(...all);
    } catch {
      // Ignore if browser forbids generic service enumeration.
    }
  }

  for (const svc of candidateServices) {
    try {
      const chars = await svc.getCharacteristics();
      const found = findBestCharacteristics(chars);
      if (found.writeChar) {
        return {
          writeChar: found.writeChar,
          notifyChar: found.notifyChar,
        };
      }
    } catch {
      // Continue inspecting remaining services.
    }
  }

  throw new Error(
    "Layanan printer Bluetooth (GATT writable characteristic) tidak ditemukan.",
  );
}

export function toSavedBluetoothDevice(
  device: BluetoothDeviceLike,
): SavedPrinterDevice {
  const cleanName = device.name?.trim() || "Printer BLE 58mm";
  const shortId =
    device.id.length > 18
      ? `${device.id.slice(0, 8)}...${device.id.slice(-6)}`
      : device.id;

  return {
    id: device.id,
    name: cleanName,
    addressOrSerial: shortId,
    transport: "web_bluetooth",
    isDefault: true,
    lastConnectedAt: new Date().toISOString(),
  };
}

export async function connectBluetoothDevice(
  device: BluetoothDeviceLike,
  onDisconnected?: () => void,
): Promise<PrinterTransportSession> {
  if (!device.gatt) {
    throw new Error("Perangkat Bluetooth ini tidak mendukung GATT.");
  }

  const server = await device.gatt.connect();
  const { writeChar, notifyChar } =
    await resolveWritableCharacteristics(server);

  const savedDevice = toSavedBluetoothDevice(device);

  const handleDisconnect = () => {
    onDisconnected?.();
  };
  device.addEventListener("gattserverdisconnected", handleDisconnect);

  return {
    device: savedDevice,
    transport: "web_bluetooth",
    queryStatus: (timeoutMs = 350) =>
      queryBluetoothStatus(writeChar, notifyChar, timeoutMs),
    write: (bytes: Uint8Array) => writeChunked(writeChar, bytes),
    disconnect: async () => {
      device.removeEventListener("gattserverdisconnected", handleDisconnect);
      if (device.gatt?.connected) {
        device.gatt.disconnect();
      }
    },
  };
}
