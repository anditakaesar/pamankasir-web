"use client";

import {
  AlertCircle,
  Bluetooth,
  Check,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
  Usb,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { MobileActionBar } from "@/components/layout/mobile-action-bar";
import { MobileTopBar } from "@/components/layout/mobile-top-bar";
import { useThermalPrinter } from "@/components/printer/printer-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/format";
import { useI18n } from "@/lib/i18n/i18n-provider";
import type { ReceiptTextLine } from "@/lib/pos/receipt-formatter";
import type { ThermalTransport } from "@/lib/printer/types";
import { formatTestPrintReceipt } from "@/lib/settings/test-print";
import type { StorePrinterDto } from "@/lib/settings/types";

const STATIC_PREVIEW_TIME = "2026-12-23T09:41:00+07:00";

function subscribeNoop() {
  return () => {};
}

function renderLines(
  lines: ReceiptTextLine[],
  keyPrefix: string,
  monochromePrint = false,
) {
  return lines.map((line, idx) => (
    <div
      key={`${keyPrefix}-${idx}`}
      className={cn(
        "whitespace-pre",
        line.tone === "bold" && "font-bold",
        monochromePrint
          ? "text-black"
          : line.tone === "muted"
            ? "text-ink-secondary"
            : "text-[#111827]",
      )}
    >
      {line.text || " "}
    </div>
  ));
}

export interface PrinterSettingsWorkspaceProps {
  store: StorePrinterDto;
}

export function PrinterSettingsWorkspace({
  store,
}: PrinterSettingsWorkspaceProps) {
  const { t, language } = useI18n();
  const isMounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  const {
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
    printTestStrip,
  } = useThermalPrinter();

  const [printTimestamp, setPrintTimestamp] = useState<string | null>(null);
  const [connectMenuOpen, setConnectMenuOpen] = useState(false);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [userGuideOpen, setUserGuideOpen] = useState<boolean | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const hasAnyDirectSupport = capabilities.webBluetooth || capabilities.webUsb;
  const shouldAutoExpandGuide =
    hydrated && (!hasAnyDirectSupport || printMode === "BROWSER_58MM");
  const guideOpen = userGuideOpen ?? shouldAutoExpandGuide;

  useEffect(() => {
    if (!connectMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setConnectMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [connectMenuOpen]);

  const transportLabel = (transport: ThermalTransport) =>
    transport === "web_bluetooth" ? "Web Bluetooth" : "WebUSB";

  const previewReceipt = useMemo(
    () =>
      formatTestPrintReceipt({
        storeName: store.name,
        address: store.address,
        phone: store.phone,
        printedAt: printTimestamp ?? STATIC_PREVIEW_TIME,
        language,
        modeLabel: activeDevice
          ? transportLabel(activeDevice.transport)
          : undefined,
      }),
    [
      store.name,
      store.address,
      store.phone,
      printTimestamp,
      language,
      activeDevice,
    ],
  );

  const triggerBrowserPrint = () => {
    setPrintTimestamp(new Date().toISOString());
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  const handleTestPrint = async () => {
    await printTestStrip(
      {
        storeName: store.name,
        address: store.address,
        phone: store.phone,
        printedAt: new Date().toISOString(),
        language,
      },
      triggerBrowserPrint,
    );
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshDevices();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleConnectBluetooth = async () => {
    setConnectMenuOpen(false);
    setConnectModalOpen(false);
    await connectBluetooth();
  };

  const handleConnectUsb = async () => {
    setConnectMenuOpen(false);
    setConnectModalOpen(false);
    await connectUsb();
  };

  const isConnecting = status === "connecting";
  const isConnected = Boolean(activeDevice);

  const statusBadge = isConnecting ? (
    <Badge variant="neutral">{t("printer.statusConnecting")}</Badge>
  ) : isConnected ? (
    <Badge variant="success">{t("printer.statusConnected")}</Badge>
  ) : (
    <Badge variant="neutral">{t("printer.statusBrowserMode")}</Badge>
  );

  const compatNotice =
    hydrated && !hasAnyDirectSupport ? (
      <div className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-surface-subtle px-4 py-3.5 text-sm text-ink-secondary">
        <Info
          className="mt-0.5 size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          {!capabilities.secureContext
            ? t("printer.insecureContextNotice")
            : t("printer.unsupportedBrowserNotice")}
        </p>
      </div>
    ) : null;

  const connectOptionsContent = (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={!capabilities.webBluetooth || isConnecting}
        onClick={handleConnectBluetooth}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-55"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-active-pill text-primary">
          <Bluetooth className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-primary">
            {t("printer.connectBluetooth")}
          </span>
          <span className="block text-xs text-ink-secondary">
            {capabilities.webBluetooth
              ? t("printer.connectBluetoothDesc")
              : t("printer.optionUnsupported")}
          </span>
        </span>
      </button>

      <button
        type="button"
        disabled={!capabilities.webUsb || isConnecting}
        onClick={handleConnectUsb}
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-left transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-55"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-tonal text-ink-primary">
          <Usb className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-primary">
            {t("printer.connectUsb")}
          </span>
          <span className="block text-xs text-ink-secondary">
            {capabilities.webUsb
              ? t("printer.connectUsbDesc")
              : t("printer.optionUnsupported")}
          </span>
        </span>
      </button>
    </div>
  );

  const savedDevicesCard = (
    <div className="rounded-2xl border border-border-subtle bg-surface p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink-primary">
          {t("printer.savedDevicesTitle", { count: savedDevices.length })}
        </h3>
        <span className="text-xs font-medium text-ink-secondary">
          {t("printer.savedDevicesSubtitle")}
        </span>
      </div>

      {savedDevices.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-border-strong bg-surface-subtle px-4 py-5 text-center">
          <p className="text-sm font-medium text-ink-primary">
            {t("printer.emptyDevicesTitle")}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            {t("printer.emptyDevicesDesc")}
          </p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {savedDevices.map((device) => {
            const isDeviceActive = activeDevice?.id === device.id;
            const DeviceIcon =
              device.transport === "web_bluetooth" ? Bluetooth : Usb;

            return (
              <li
                key={device.id}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3 transition-colors",
                  isDeviceActive
                    ? "border-primary bg-primary-tint"
                    : "border-border-subtle bg-surface",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    isDeviceActive
                      ? "bg-primary-container text-primary"
                      : "bg-surface-tonal text-ink-secondary",
                  )}
                >
                  <DeviceIcon className="size-5" aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-primary">
                    {device.name}
                  </p>
                  <p className="truncate text-xs text-ink-secondary">
                    {transportLabel(device.transport)} •{" "}
                    {device.addressOrSerial}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isDeviceActive ? (
                    <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-active-pill px-3 text-xs font-semibold text-primary">
                      <Check className="size-3.5" aria-hidden="true" />
                      <span className="hidden md:inline">
                        {t("printer.primaryPrinterBadge")}
                      </span>
                      <span className="md:hidden">
                        {t("printer.activeShortBadge")}
                      </span>
                    </span>
                  ) : (
                    <Button
                      variant="outlined"
                      onClick={() => void selectSavedDevice(device.id)}
                      disabled={isConnecting}
                      className="min-h-11 rounded-full px-4 text-xs"
                    >
                      {t("printer.selectDevice")}
                    </Button>
                  )}

                  <button
                    type="button"
                    aria-label={t("printer.removeDeviceAria", {
                      name: device.name,
                    })}
                    onClick={() => void removeSavedDevice(device.id)}
                    className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );

  const browserGuideAccordion = (
    <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <button
        type="button"
        aria-expanded={guideOpen}
        onClick={() => setUserGuideOpen(!guideOpen)}
        className="flex min-h-13 w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-subtle md:px-5"
      >
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink-primary">
            {t("printer.guideToggleTitle")}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {t("printer.guideToggleSubtitle")}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "size-5 shrink-0 text-ink-secondary transition-transform",
            guideOpen && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {guideOpen ? (
        <div className="grid grid-cols-1 items-start gap-5 border-t border-border-subtle p-4 md:p-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <p className="text-xs leading-relaxed text-ink-secondary">
              {t("printer.guideIntro")}
            </p>
            <ul className="mt-3.5 flex flex-col gap-2.5 text-sm text-ink-primary">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span>{t("printer.guidePaperSize")}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span>{t("printer.guideMargin")}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span>{t("printer.guideHeaders")}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-success"
                  aria-hidden="true"
                />
                <span>{t("printer.guideScale")}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-border-subtle bg-surface-tonal p-4">
            <p className="mb-2.5 text-[11px] font-bold tracking-wider text-ink-secondary uppercase">
              {t("printer.previewStripTitle")}
            </p>
            <div className="flex justify-center">
              <div
                aria-label={t("printer.previewStripAria")}
                className="w-[244px] rounded-sm border border-border-subtle bg-white px-3.5 py-3.5 font-mono text-[10.5px] leading-[1.45] text-[#111827] shadow-xs"
              >
                {renderLines(previewReceipt.lines, "preview")}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <div className="flex h-full flex-col md:block md:h-auto">
        {/* Mobile Top Bar (M20) */}
        <MobileTopBar
          title={t("printer.title")}
          backHref="/pengaturan"
          backLabel={t("common.backToSettings")}
          actions={
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing || isConnecting}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border-subtle bg-surface-subtle px-3.5 text-xs font-semibold text-ink-primary transition-colors hover:bg-surface-tonal disabled:opacity-60"
            >
              {isRefreshing ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>{t("printer.refreshShort")}</span>
            </button>
          }
        />

        <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 md:max-w-5xl md:gap-5 md:overflow-visible md:p-0">
          {/* Desktop/Tablet Header (13) */}
          <header className="hidden items-start justify-between gap-4 md:flex">
            <div className="min-w-0">
              <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
                {t("printer.title")}
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                {t("printer.subtitle")}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <Button
                variant="outlined"
                onClick={() => void handleRefresh()}
                disabled={isRefreshing || isConnecting}
                className="min-h-11 rounded-full px-5"
              >
                <RefreshCw
                  className={cn("size-4", isRefreshing && "animate-spin")}
                  aria-hidden="true"
                />
                <span>{t("printer.refresh")}</span>
              </Button>

              <div className="relative" ref={dropdownRef}>
                <Button
                  variant="primary"
                  onClick={() => setConnectMenuOpen((prev) => !prev)}
                  disabled={isConnecting}
                  aria-expanded={connectMenuOpen}
                  aria-haspopup="menu"
                  className="min-h-11 rounded-full px-5"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  <span>{t("printer.connectCta")}</span>
                </Button>

                {connectMenuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 z-30 mt-2 w-80 rounded-2xl border border-border-subtle bg-surface p-2.5 shadow-lg"
                  >
                    {connectOptionsContent}
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          {/* Mobile: Fallback Toggle Card First (matches M20) */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 md:hidden">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-ink-primary">
                  {t("printer.mobileBrowserTitle")}
                </h3>
                <span className="rounded-full bg-primary-container px-2.5 py-0.5 text-[11px] font-semibold text-on-primary-container">
                  {t("printer.colsPill")}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                {t("printer.mobileBrowserDesc")}
              </p>
            </div>
            <Switch
              checked={browserFallbackEnabled}
              onCheckedChange={setBrowserFallbackEnabled}
              aria-label={t("printer.fallbackTitle")}
            />
          </div>

          {compatNotice}

          {/* Active Status Banner */}
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 p-4 md:p-5",
              isConnected
                ? "border-success/50 bg-[#dcfce7]/55 md:border-primary md:bg-primary-tint"
                : lastError
                  ? "border-danger/40 bg-danger-bg/40"
                  : "border-border-subtle bg-surface",
            )}
          >
            <div className="flex min-w-0 flex-1 items-start gap-3.5 md:gap-4">
              <span
                className={cn(
                  "flex size-12 shrink-0 items-center justify-center rounded-2xl",
                  isConnected
                    ? "bg-surface text-success md:bg-primary-container md:text-primary"
                    : lastError
                      ? "bg-danger-bg text-danger"
                      : "bg-active-pill text-primary",
                )}
              >
                {lastError && !isConnected ? (
                  <AlertCircle className="size-6" aria-hidden="true" />
                ) : (
                  <Printer className="size-6" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-ink-primary">
                    {activeDevice
                      ? t("printer.selectedTitle", { name: activeDevice.name })
                      : t("printer.browserFallbackActiveTitle")}
                  </h3>
                  {statusBadge}
                </div>

                <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                  {activeDevice
                    ? t("printer.selectedMeta", {
                        transport: transportLabel(activeDevice.transport),
                        address: activeDevice.addressOrSerial,
                      })
                    : t("printer.browserFallbackActiveMeta")}
                </p>

                {activeDevice ? (
                  <p className="mt-1 text-xs font-semibold text-primary">
                    {t("printer.defaultSavedHint")}
                  </p>
                ) : lastError ? (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {lastError}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="hidden shrink-0 items-center gap-2.5 md:flex">
              {isConnected ? (
                <Button
                  variant="outlined"
                  onClick={() => void disconnect()}
                  disabled={isPrinting}
                  className="min-h-11 rounded-full px-5"
                >
                  {t("printer.disconnect")}
                </Button>
              ) : null}

              <Button
                variant="primary"
                onClick={() => void handleTestPrint()}
                disabled={isPrinting || isConnecting}
                className="min-h-11 rounded-full px-6"
              >
                {isPrinting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Printer className="size-4" aria-hidden="true" />
                )}
                <span>
                  {isPrinting
                    ? t("printer.printing")
                    : t("printer.testPrintShort")}
                </span>
              </Button>
            </div>
          </div>

          {savedDevicesCard}

          {/* Mobile: Connect New Printer Pill (M20) */}
          <button
            type="button"
            onClick={() => setConnectModalOpen(true)}
            disabled={isConnecting}
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary-container px-5 text-sm font-semibold text-on-primary-container transition-opacity hover:opacity-90 disabled:opacity-60 md:hidden"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>{t("printer.connectNewMobile")}</span>
          </button>

          {/* Desktop/Tablet: Fallback Browser Print Switch Card (13) */}
          <div className="hidden items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5 md:flex">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-ink-primary">
                {t("printer.fallbackTitle")}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                {t("printer.fallbackDesc")}
              </p>
            </div>
            <Switch
              checked={browserFallbackEnabled}
              onCheckedChange={setBrowserFallbackEnabled}
              aria-label={t("printer.fallbackTitle")}
            />
          </div>

          {browserGuideAccordion}
        </section>

        {/* Mobile Bottom Bar (M20) */}
        <MobileActionBar>
          <div className="flex gap-2.5">
            {isConnected ? (
              <Button
                variant="outlined"
                size="lg"
                onClick={() => void disconnect()}
                disabled={isPrinting}
                className="min-h-12 shrink-0 rounded-full border-danger/50 px-5 text-danger hover:bg-danger-bg"
              >
                {t("printer.disconnect")}
              </Button>
            ) : null}

            <Button
              variant="primary"
              size="lg"
              onClick={() => void handleTestPrint()}
              disabled={isPrinting || isConnecting}
              className="min-h-12 flex-1 rounded-full"
            >
              {isPrinting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Printer className="size-4" aria-hidden="true" />
              )}
              <span>
                {isPrinting
                  ? t("printer.printing")
                  : t("printer.testPrintShort")}
              </span>
            </Button>
          </div>
        </MobileActionBar>
      </div>

      {/* Mobile Connect Printer Picker Modal */}
      <Modal
        open={connectModalOpen}
        onClose={() => setConnectModalOpen(false)}
        title={t("printer.connectCta")}
        className="max-w-sm"
      >
        {connectOptionsContent}
      </Modal>

      {isMounted
        ? createPortal(
            <div data-print-receipt aria-hidden="true">
              {renderLines(previewReceipt.lines, "print", true)}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
