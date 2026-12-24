import type { PrintMode } from "@/lib/pos/types";
import type { PrinterStatusCheck } from "./escpos-encoder";

export type { PrintMode };

export type ThermalTransport = "web_bluetooth" | "web_usb";

export type PrinterConnectionStatus =
  "disconnected" | "connecting" | "connected" | "printing" | "error";

export interface SavedPrinterDevice {
  id: string;
  name: string;
  addressOrSerial: string;
  transport: ThermalTransport;
  isDefault: boolean;
  lastConnectedAt: string;
  usbVendorId?: number;
  usbProductId?: number;
}

export interface PrinterCapabilities {
  secureContext: boolean;
  webBluetooth: boolean;
  webBluetoothGetDevices: boolean;
  webUsb: boolean;
}

export interface PrinterPrefs {
  savedDevices: SavedPrinterDevice[];
  browserFallbackEnabled: boolean;
}

export interface PrinterTransportSession {
  device: SavedPrinterDevice;
  transport: ThermalTransport;
  queryStatus: (timeoutMs?: number) => Promise<PrinterStatusCheck>;
  write: (bytes: Uint8Array) => Promise<void>;
  disconnect: () => Promise<void>;
}

export interface PrintResult {
  ok: boolean;
  method: "web_bluetooth" | "web_usb" | "browser" | "none";
  deviceName?: string;
  fellBack?: boolean;
  error?: string;
  issue?: PrinterStatusCheck["issue"];
}

export function isUserCancelledError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === "NotFoundError" ||
    error.name === "AbortError" ||
    /cancelled|canceled/i.test(error.message)
  );
}

export function transportToPrintMode(transport: ThermalTransport): PrintMode {
  return transport === "web_bluetooth" ? "WEB_BLUETOOTH" : "WEB_USB";
}

export function detectPrinterCapabilities(): PrinterCapabilities {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      secureContext: false,
      webBluetooth: false,
      webBluetoothGetDevices: false,
      webUsb: false,
    };
  }

  const secureContext = window.isSecureContext;
  const nav = navigator as NavigatorWithPrinterApis;
  const webBluetooth = secureContext && Boolean(nav.bluetooth?.requestDevice);
  const webBluetoothGetDevices =
    webBluetooth && typeof nav.bluetooth?.getDevices === "function";
  const webUsb = secureContext && Boolean(nav.usb?.requestDevice);

  return {
    secureContext,
    webBluetooth,
    webBluetoothGetDevices,
    webUsb,
  };
}

// --- Minimal local Web Bluetooth & WebUSB structural types ---

export interface BluetoothCharacteristicPropertiesLike {
  write?: boolean;
  writeWithoutResponse?: boolean;
  notify?: boolean;
  indicate?: boolean;
}

export interface BluetoothRemoteGATTCharacteristicLike {
  uuid: string;
  properties: BluetoothCharacteristicPropertiesLike;
  value?: DataView | null;
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
  startNotifications?: () => Promise<BluetoothRemoteGATTCharacteristicLike>;
  stopNotifications?: () => Promise<BluetoothRemoteGATTCharacteristicLike>;
  addEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
  ) => void;
  removeEventListener: (
    type: string,
    listener: EventListenerOrEventListenerObject,
  ) => void;
}

export interface BluetoothRemoteGATTServiceLike {
  uuid: string;
  getCharacteristics: () => Promise<BluetoothRemoteGATTCharacteristicLike[]>;
}

export interface BluetoothRemoteGATTServerLike {
  connected: boolean;
  connect: () => Promise<BluetoothRemoteGATTServerLike>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<BluetoothRemoteGATTServiceLike>;
  getPrimaryServices?: () => Promise<BluetoothRemoteGATTServiceLike[]>;
}

export interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface BluetoothApiLike {
  requestDevice: (options: {
    acceptAllDevices?: boolean;
    optionalServices?: string[];
  }) => Promise<BluetoothDeviceLike>;
  getDevices?: () => Promise<BluetoothDeviceLike[]>;
}

export interface USBEndpointLike {
  endpointNumber: number;
  direction: "in" | "out";
  type: "bulk" | "interrupt" | "isochronous";
  packetSize: number;
}

export interface USBAlternateInterfaceLike {
  alternateSetting: number;
  interfaceClass: number;
  endpoints: USBEndpointLike[];
}

export interface USBInterfaceLike {
  interfaceNumber: number;
  alternates: USBAlternateInterfaceLike[];
}

export interface USBConfigurationLike {
  configurationValue: number;
  interfaces: USBInterfaceLike[];
}

export interface USBOutTransferResultLike {
  bytesWritten: number;
  status: "ok" | "stall" | "babble";
}

export interface USBInTransferResultLike {
  data?: DataView;
  status: "ok" | "stall" | "babble";
}

export interface USBDeviceLike {
  vendorId: number;
  productId: number;
  productName?: string;
  manufacturerName?: string;
  serialNumber?: string;
  opened: boolean;
  configuration: USBConfigurationLike | null;
  configurations: USBConfigurationLike[];
  open: () => Promise<void>;
  close: () => Promise<void>;
  selectConfiguration: (configurationValue: number) => Promise<void>;
  claimInterface: (interfaceNumber: number) => Promise<void>;
  releaseInterface: (interfaceNumber: number) => Promise<void>;
  transferOut: (
    endpointNumber: number,
    data: BufferSource,
  ) => Promise<USBOutTransferResultLike>;
  transferIn: (
    endpointNumber: number,
    length: number,
  ) => Promise<USBInTransferResultLike>;
}

export interface USBApiLike {
  requestDevice: (options: {
    filters: Array<{
      classCode?: number;
      vendorId?: number;
      productId?: number;
    }>;
  }) => Promise<USBDeviceLike>;
  getDevices: () => Promise<USBDeviceLike[]>;
  addEventListener: (
    type: string,
    listener: (event: USBConnectionEventLike) => void,
  ) => void;
  removeEventListener: (
    type: string,
    listener: (event: USBConnectionEventLike) => void,
  ) => void;
}

export interface USBConnectionEventLike {
  device: USBDeviceLike;
}

export interface NavigatorWithPrinterApis extends Navigator {
  bluetooth?: BluetoothApiLike;
  usb?: USBApiLike;
}
