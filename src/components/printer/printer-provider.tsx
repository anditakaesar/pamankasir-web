"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { ThermalReceiptBlock } from "@/lib/pos/receipt-formatter";
import {
  encodeReceiptToEscPos,
  encodeTestPrintEscPos,
  type PrinterStatusIssue,
  type TestPrintEscPosInput,
} from "@/lib/printer/escpos-encoder";
import {
  loadPrinterPrefs,
  markDefaultPrinter,
  removeSavedPrinter,
  savePrinterPrefs,
  upsertSavedPrinter,
} from "@/lib/printer/storage";
import {
  detectPrinterCapabilities,
  isUserCancelledError,
  transportToPrintMode,
  type PrinterCapabilities,
  type PrinterConnectionStatus,
  type PrinterTransportSession,
  type PrintMode,
  type PrintResult,
  type SavedPrinterDevice,
  type ThermalTransport,
} from "@/lib/printer/types";
import {
  connectBluetoothDevice,
  findPersistedBluetoothDevice,
  requestBluetoothPrinter,
} from "@/lib/printer/web-bluetooth";
import {
  connectUsbDevice,
  findPersistedUsbDevice,
  requestUsbPrinter,
} from "@/lib/printer/web-usb";

const INITIAL_CAPABILITIES: PrinterCapabilities = {
  secureContext: false,
  webBluetooth: false,
  webBluetoothGetDevices: false,
  webUsb: false,
};

export interface ThermalPrinterContextValue {
  hydrated: boolean;
  capabilities: PrinterCapabilities;
  printMode: PrintMode;
  status: PrinterConnectionStatus;
  activeDevice: SavedPrinterDevice | null;
  savedDevices: SavedPrinterDevice[];
  browserFallbackEnabled: boolean;
  lastError: string | null;
  isPrinting: boolean;
  connectBluetooth: () => Promise<boolean>;
  connectUsb: () => Promise<boolean>;
  selectSavedDevice: (deviceId: string) => Promise<boolean>;
  disconnect: () => Promise<void>;
  removeSavedDevice: (deviceId: string) => Promise<void>;
  refreshDevices: () => Promise<void>;
  setBrowserFallbackEnabled: (enabled: boolean) => void;
  setPreferredPrintMode: (mode: PrintMode) => Promise<void>;
  printReceipt: (
    receipt: ThermalReceiptBlock,
    onBrowserFallback: () => void,
  ) => Promise<PrintResult>;
  printTestStrip: (
    input: TestPrintEscPosInput,
    onBrowserFallback: () => void,
  ) => Promise<PrintResult>;
}

const ThermalPrinterContext = createContext<ThermalPrinterContextValue | null>(
  null,
);

export interface PrinterProviderProps {
  storeId: string;
  initialPrintMode: PrintMode;
  children: ReactNode;
}

export function PrinterProvider({
  storeId,
  initialPrintMode,
  children,
}: PrinterProviderProps) {
  const { showToast } = useToast();
  const { t, language } = useI18n();

  const [hydrated, setHydrated] = useState(false);
  const [capabilities, setCapabilities] =
    useState<PrinterCapabilities>(INITIAL_CAPABILITIES);
  const [printMode, setPrintMode] = useState<PrintMode>(initialPrintMode);
  const [savedDevices, setSavedDevices] = useState<SavedPrinterDevice[]>([]);
  const [browserFallbackEnabled, setBrowserFallbackEnabledState] =
    useState(true);
  const [activeDevice, setActiveDevice] = useState<SavedPrinterDevice | null>(
    null,
  );
  const [status, setStatus] = useState<PrinterConnectionStatus>("disconnected");
  const [lastError, setLastError] = useState<string | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  const sessionRef = useRef<PrinterTransportSession | null>(null);
  const writeQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const savedDevicesRef = useRef<SavedPrinterDevice[]>([]);
  const browserFallbackRef = useRef(true);
  const printModeRef = useRef<PrintMode>(initialPrintMode);
  const autoReconnectRanRef = useRef<string | null>(null);

  useEffect(() => {
    savedDevicesRef.current = savedDevices;
  }, [savedDevices]);

  useEffect(() => {
    browserFallbackRef.current = browserFallbackEnabled;
  }, [browserFallbackEnabled]);

  useEffect(() => {
    printModeRef.current = printMode;
  }, [printMode]);

  const persistPrefs = useCallback(
    (nextDevices: SavedPrinterDevice[], nextFallback: boolean) => {
      savedDevicesRef.current = nextDevices;
      browserFallbackRef.current = nextFallback;
      savePrinterPrefs(storeId, {
        savedDevices: nextDevices,
        browserFallbackEnabled: nextFallback,
      });
    },
    [storeId],
  );

  const persistPrintMode = useCallback(async (nextMode: PrintMode) => {
    printModeRef.current = nextMode;
    setPrintMode(nextMode);
    try {
      await fetch("/api/store/print-mode", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ printMode: nextMode }),
      });
    } catch {
      // Keep local mode responsive; next reload will sync from DB.
    }
  }, []);

  const enqueueSerial = useCallback(
    <T,>(task: () => Promise<T>): Promise<T> => {
      const next = writeQueueRef.current.then(task, task);
      writeQueueRef.current = next.then(
        () => undefined,
        () => undefined,
      );
      return next;
    },
    [],
  );

  const formatIssueMessage = useCallback(
    (issue: PrinterStatusIssue | undefined): string => {
      switch (issue) {
        case "cover_open":
          return t("printer.issueCoverOpen");
        case "paper_out":
          return t("printer.issuePaperOut");
        case "offline":
          return t("printer.issueOffline");
        default:
          return t("printer.issueGeneric");
      }
    },
    [t],
  );

  const attachSession = useCallback(
    async (
      nextSession: PrinterTransportSession,
      options: { updateMode?: boolean; announce?: boolean } = {},
    ) => {
      const previous = sessionRef.current;
      sessionRef.current = nextSession;

      if (previous && previous !== nextSession) {
        try {
          await previous.disconnect();
        } catch {
          // Ignore teardown errors on previous session.
        }
      }

      const nextDevices = upsertSavedPrinter(
        savedDevicesRef.current,
        nextSession.device,
        true,
      );
      setSavedDevices(nextDevices);
      persistPrefs(nextDevices, browserFallbackRef.current);
      setActiveDevice(nextSession.device);
      setStatus("connected");
      setLastError(null);

      if (options.updateMode !== false) {
        void persistPrintMode(transportToPrintMode(nextSession.transport));
      }

      if (options.announce !== false) {
        showToast(
          t("printer.connectedToast", { name: nextSession.device.name }),
          "success",
        );
      }
    },
    [persistPrefs, persistPrintMode, showToast, t],
  );

  const makeDisconnectHandler = useCallback(
    (deviceId: string) => () => {
      if (sessionRef.current?.device.id === deviceId) {
        sessionRef.current = null;
        setActiveDevice(null);
        setStatus("disconnected");
      }
    },
    [],
  );

  const trySilentReconnect = useCallback(
    async (
      target: SavedPrinterDevice,
      options: { announce?: boolean } = {},
    ): Promise<boolean> => {
      try {
        if (target.transport === "web_usb") {
          const usbDevice = await findPersistedUsbDevice(target);
          if (!usbDevice) return false;
          setStatus("connecting");
          const session = await connectUsbDevice(
            usbDevice,
            makeDisconnectHandler(target.id),
          );
          await attachSession(session, {
            updateMode: false,
            announce: options.announce ?? false,
          });
          return true;
        }

        const btDevice = await findPersistedBluetoothDevice(target.id);
        if (!btDevice) return false;
        setStatus("connecting");
        const session = await connectBluetoothDevice(
          btDevice,
          makeDisconnectHandler(target.id),
        );
        await attachSession(session, {
          updateMode: false,
          announce: options.announce ?? false,
        });
        return true;
      } catch {
        setStatus(sessionRef.current ? "connected" : "disconnected");
        return false;
      }
    },
    [attachSession, makeDisconnectHandler],
  );

  // Hydrate browser capabilities + localStorage preferences and attempt silent reconnect once.
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      await Promise.resolve();
      if (cancelled) return;

      const detected = detectPrinterCapabilities();
      const prefs = loadPrinterPrefs(storeId);
      savedDevicesRef.current = prefs.savedDevices;
      browserFallbackRef.current = prefs.browserFallbackEnabled;

      setCapabilities(detected);
      setSavedDevices(prefs.savedDevices);
      setBrowserFallbackEnabledState(prefs.browserFallbackEnabled);
      setHydrated(true);

      if (autoReconnectRanRef.current === storeId) return;
      autoReconnectRanRef.current = storeId;

      if (
        printModeRef.current !== "BROWSER_58MM" &&
        prefs.savedDevices.length > 0
      ) {
        const preferred =
          prefs.savedDevices.find((d) => d.isDefault) ?? prefs.savedDevices[0];
        if (preferred) {
          const canTry =
            (preferred.transport === "web_usb" && detected.webUsb) ||
            (preferred.transport === "web_bluetooth" &&
              detected.webBluetoothGetDevices);
          if (canTry) {
            await trySilentReconnect(preferred, { announce: false });
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [storeId, trySilentReconnect]);

  // Clean up live hardware connection when provider unmounts.
  useEffect(() => {
    return () => {
      const current = sessionRef.current;
      sessionRef.current = null;
      if (current) {
        void current.disconnect();
      }
    };
  }, []);

  const connectBluetooth = useCallback(async (): Promise<boolean> => {
    const detected = detectPrinterCapabilities();
    setCapabilities(detected);
    if (!detected.webBluetooth) {
      showToast(t("printer.bluetoothUnsupported"), "error");
      return false;
    }

    setLastError(null);
    setStatus("connecting");
    try {
      const device = await requestBluetoothPrinter();
      const session = await connectBluetoothDevice(
        device,
        makeDisconnectHandler(device.id),
      );
      await attachSession(session, { updateMode: true, announce: true });
      return true;
    } catch (error) {
      if (isUserCancelledError(error)) {
        setStatus(sessionRef.current ? "connected" : "disconnected");
        return false;
      }
      const message =
        error instanceof Error && error.message
          ? error.message
          : t("printer.connectFailed");
      setLastError(message);
      setStatus(sessionRef.current ? "connected" : "error");
      showToast(message, "error");
      return false;
    }
  }, [attachSession, makeDisconnectHandler, showToast, t]);

  const connectUsb = useCallback(async (): Promise<boolean> => {
    const detected = detectPrinterCapabilities();
    setCapabilities(detected);
    if (!detected.webUsb) {
      showToast(t("printer.usbUnsupported"), "error");
      return false;
    }

    setLastError(null);
    setStatus("connecting");
    try {
      const device = await requestUsbPrinter();
      const session = await connectUsbDevice(
        device,
        makeDisconnectHandler(
          device.serialNumber
            ? `usb:${device.vendorId.toString(16).padStart(4, "0")}:${device.productId.toString(16).padStart(4, "0")}:${device.serialNumber}`
            : `usb:${device.vendorId.toString(16).padStart(4, "0")}:${device.productId.toString(16).padStart(4, "0")}`,
        ),
      );
      await attachSession(session, { updateMode: true, announce: true });
      return true;
    } catch (error) {
      if (isUserCancelledError(error)) {
        setStatus(sessionRef.current ? "connected" : "disconnected");
        return false;
      }
      const message =
        error instanceof Error && error.message
          ? error.message
          : t("printer.connectFailed");
      setLastError(message);
      setStatus(sessionRef.current ? "connected" : "error");
      showToast(message, "error");
      return false;
    }
  }, [attachSession, makeDisconnectHandler, showToast, t]);

  const selectSavedDevice = useCallback(
    async (deviceId: string): Promise<boolean> => {
      const target = savedDevicesRef.current.find((d) => d.id === deviceId);
      if (!target) return false;

      if (sessionRef.current?.device.id === deviceId) {
        const nextDevices = markDefaultPrinter(
          savedDevicesRef.current,
          deviceId,
        );
        setSavedDevices(nextDevices);
        persistPrefs(nextDevices, browserFallbackRef.current);
        await persistPrintMode(transportToPrintMode(target.transport));
        return true;
      }

      const silentOk = await trySilentReconnect(target, { announce: true });
      if (silentOk) {
        await persistPrintMode(transportToPrintMode(target.transport));
        return true;
      }

      // Fall back to user-gesture pairing picker for that transport.
      return target.transport === "web_bluetooth"
        ? connectBluetooth()
        : connectUsb();
    },
    [
      connectBluetooth,
      connectUsb,
      persistPrefs,
      persistPrintMode,
      trySilentReconnect,
    ],
  );

  const disconnect = useCallback(async (): Promise<void> => {
    await enqueueSerial(async () => {
      const current = sessionRef.current;
      sessionRef.current = null;
      if (current) {
        try {
          await current.disconnect();
        } catch {
          // Ignore disconnect errors.
        }
        showToast(
          t("printer.disconnectedToast", { name: current.device.name }),
          "info",
        );
      }
      setActiveDevice(null);
      setStatus("disconnected");
      setLastError(null);
    });
  }, [enqueueSerial, showToast, t]);

  const removeSavedDevice = useCallback(
    async (deviceId: string): Promise<void> => {
      if (sessionRef.current?.device.id === deviceId) {
        await disconnect();
      }
      const nextDevices = removeSavedPrinter(savedDevicesRef.current, deviceId);
      setSavedDevices(nextDevices);
      persistPrefs(nextDevices, browserFallbackRef.current);
      if (nextDevices.length === 0 && printModeRef.current !== "BROWSER_58MM") {
        await persistPrintMode("BROWSER_58MM");
      }
      showToast(t("printer.deviceRemovedToast"), "info");
    },
    [disconnect, persistPrefs, persistPrintMode, showToast, t],
  );

  const refreshDevices = useCallback(async (): Promise<void> => {
    const detected = detectPrinterCapabilities();
    setCapabilities(detected);

    if (sessionRef.current) {
      showToast(
        t("printer.connectedToast", { name: sessionRef.current.device.name }),
        "info",
      );
      return;
    }

    const candidates = savedDevicesRef.current;
    const ordered = [
      ...candidates.filter((d) => d.isDefault),
      ...candidates.filter((d) => !d.isDefault),
    ];

    for (const candidate of ordered) {
      const ok = await trySilentReconnect(candidate, { announce: true });
      if (ok) return;
    }

    showToast(t("printer.refreshNoDeviceToast"), "info");
  }, [showToast, t, trySilentReconnect]);

  const setBrowserFallbackEnabled = useCallback(
    (enabled: boolean) => {
      setBrowserFallbackEnabledState(enabled);
      persistPrefs(savedDevicesRef.current, enabled);
    },
    [persistPrefs],
  );

  const setPreferredPrintMode = useCallback(
    async (mode: PrintMode) => {
      await persistPrintMode(mode);
    },
    [persistPrintMode],
  );

  const executeDirectPrint = useCallback(
    async (
      encodeBytes: (transport: ThermalTransport) => Uint8Array,
      onBrowserFallback: () => void,
    ): Promise<PrintResult> => {
      return await enqueueSerial(async (): Promise<PrintResult> => {
        const session = sessionRef.current;

        if (!session) {
          if (browserFallbackRef.current) {
            onBrowserFallback();
            return { ok: true, method: "browser", fellBack: false };
          }
          const msg = t("printer.noPrinterNoFallback");
          showToast(msg, "error");
          return { ok: false, method: "none", error: msg };
        }

        setIsPrinting(true);
        setStatus("printing");
        setLastError(null);

        try {
          const statusCheck = await session.queryStatus(350);
          if (statusCheck.known && !statusCheck.ready) {
            const issueMsg = formatIssueMessage(statusCheck.issue);
            setLastError(issueMsg);
            setStatus("connected");
            showToast(issueMsg, "error");
            return {
              ok: false,
              method: session.transport,
              deviceName: session.device.name,
              issue: statusCheck.issue,
              error: issueMsg,
            };
          }

          const payload = encodeBytes(session.transport);
          await session.write(payload);

          setStatus("connected");
          showToast(
            t("printer.sentToast", { name: session.device.name }),
            "success",
          );
          return {
            ok: true,
            method: session.transport,
            deviceName: session.device.name,
          };
        } catch (error) {
          const message =
            error instanceof Error && error.message
              ? error.message
              : t("printer.printFailed");
          setLastError(message);
          setStatus(sessionRef.current ? "connected" : "error");

          if (browserFallbackRef.current) {
            showToast(t("printer.fallbackAfterError"), "info");
            onBrowserFallback();
            return {
              ok: true,
              method: "browser",
              fellBack: true,
              error: message,
            };
          }

          showToast(message, "error");
          return {
            ok: false,
            method: session.transport,
            deviceName: session.device.name,
            error: message,
          };
        } finally {
          setIsPrinting(false);
        }
      });
    },
    [enqueueSerial, formatIssueMessage, showToast, t],
  );

  const printReceipt = useCallback(
    (receipt: ThermalReceiptBlock, onBrowserFallback: () => void) =>
      executeDirectPrint(
        () => encodeReceiptToEscPos(receipt),
        onBrowserFallback,
      ),
    [executeDirectPrint],
  );

  const printTestStrip = useCallback(
    (input: TestPrintEscPosInput, onBrowserFallback: () => void) =>
      executeDirectPrint(
        (transport) =>
          encodeTestPrintEscPos({
            ...input,
            language: input.language ?? language,
            modeLabel:
              input.modeLabel ??
              (transport === "web_bluetooth" ? "Web Bluetooth" : "WebUSB"),
          }),
        onBrowserFallback,
      ),
    [executeDirectPrint, language],
  );

  const value = useMemo<ThermalPrinterContextValue>(
    () => ({
      hydrated,
      capabilities,
      printMode,
      status,
      activeDevice,
      savedDevices,
      browserFallbackEnabled,
      lastError,
      isPrinting,
      connectBluetooth,
      connectUsb,
      selectSavedDevice,
      disconnect,
      removeSavedDevice,
      refreshDevices,
      setBrowserFallbackEnabled,
      setPreferredPrintMode,
      printReceipt,
      printTestStrip,
    }),
    [
      hydrated,
      capabilities,
      printMode,
      status,
      activeDevice,
      savedDevices,
      browserFallbackEnabled,
      lastError,
      isPrinting,
      connectBluetooth,
      connectUsb,
      selectSavedDevice,
      disconnect,
      removeSavedDevice,
      refreshDevices,
      setBrowserFallbackEnabled,
      setPreferredPrintMode,
      printReceipt,
      printTestStrip,
    ],
  );

  return (
    <ThermalPrinterContext.Provider value={value}>
      {children}
    </ThermalPrinterContext.Provider>
  );
}

export function useThermalPrinter(): ThermalPrinterContextValue {
  const ctx = useContext(ThermalPrinterContext);
  if (!ctx) {
    throw new Error("useThermalPrinter must be used inside PrinterProvider.");
  }
  return ctx;
}
