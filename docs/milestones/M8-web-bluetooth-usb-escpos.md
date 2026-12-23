# M8 — Direct Web Bluetooth / WebUSB ESC/POS 58mm Printing (Optional)

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `13. Pengaturan — Printer Thermal (58mm)` (`1280×800`)  
> **Target Effort:** ~24–36 work-hours (1 mid-level fullstack dev, ~1 week — includes physical printer testing)  
> **Prerequisite:** [M5](M5-settings-qa-deploy.md) (requires HTTPS in production & physical 58mm thermal printer for verification)

---

## Objective

Upgrade `13. Pengaturan — Printer Thermal (58mm)` and the unified `Cetak Struk` flow from Browser-only printing to direct, one-tap **ESC/POS 58mm thermal printing** over **Web Bluetooth** and **WebUSB** on Chromium browsers (Chrome/Edge on Android tablets, Windows, Linux, macOS), while automatically retaining M3's **58mm Browser Print** as a seamless fallback on iPadOS/Safari or when no direct printer is paired.

---

## Platform Constraints & Design Rules

> [!IMPORTANT]
> **HTTPS & Browser Support:** Both Web Bluetooth and WebUSB require a **Secure Context** (`https://` or `localhost`) and are supported on **Chromium-based browsers** (Chrome, Edge, Brave, Opera). **iPadOS / macOS Safari does not support Web Bluetooth or WebUSB** — the UI must detect capability gracefully and keep `Fallback Cetak Browser (58mm)` active without errors.

---

## Scope

### In Scope
- Pure, unit-tested **ESC/POS 58mm byte-stream encoder** (`src/lib/printer/escpos-encoder.ts`) consuming M3's `ThermalReceiptBlock`.
- Web Bluetooth GATT transport driver (MTU chunking + inter-chunk pacing for RPP02N / MPT-II 58mm printers) and WebUSB bulk-out transport driver.
- Unified `PrinterProvider` + `useThermalPrinter()` hook managing connection state, saved device list, `Cetak Uji`, `Putuskan`, and automatic fallback to M3's `window.print()` 58mm CSS.
- Full **`13. Pengaturan — Printer Thermal (58mm)`** UI matching `pos-web.figcraft` (`Terpilih: RPP02N` active status banner, `Muat Ulang`, `+ Hubungkan Printer`, saved devices list, and `Fallback Cetak Browser (58mm)` toggle).

### Out of Scope
- Native Bluetooth Classic RFCOMM / Android companion bridge app (browser Web Bluetooth only supports BLE GATT printers; USB thermal printers work via WebUSB).
- Graphics/logo raster bitmap printing (text-only 32-column ESC/POS keeps print speed instant and device compatibility high).

---

## Sub-Tasks & Work Breakdown

### M8.1 — Pure ESC/POS 58mm Encoder & Unit Tests (~6–8h)

#### Files to Create
- **[NEW] `src/lib/printer/escpos-encoder.ts`**:
  - Byte constants: `ESC = 0x1b`, `GS = 0x1d`, `INIT = [0x1b, 0x40]`, `ALIGN_LEFT = [0x1b, 0x61, 0x00]`, `ALIGN_CENTER = [0x1b, 0x61, 0x01]`, `BOLD_ON = [0x1b, 0x45, 0x01]`, `BOLD_OFF = [0x1b, 0x45, 0x00]`, `FEED_3 = [0x1b, 0x64, 0x03]`, `CUT_PARTIAL = [0x1d, 0x56, 0x42, 0x00]`.
  - `sanitizeEscPosAscii(text: string)`: Maps smart punctuation (`•` → `-`, `×` → `x`, `—` → `-`, `–` → `-`) into clean printable ASCII so cheap 58mm printers never emit garbled characters!
  - `encodeReceiptToEscPos(receipt: ThermalReceiptBlock): Uint8Array`: Emits clean ESC/POS byte stream from M3's already-tested 32-column receipt model (header centered bold, address/phone centered, body left-aligned, `TOTAL` bold, footer centered, 3-line feed + optional cut).
  - `encodeTestPrintEscPos(storeName: string): Uint8Array`: Emits a compact 58mm calibration test strip with a 32-char ruler.
- **[NEW] `src/lib/printer/__tests__/escpos-encoder.test.ts`**: Verifies `ESC @` header, bold/align control sequences, ASCII sanitization (no bytes `> 0x7f` in text payload), and feed trailer.

---

### M8.2 — Web Bluetooth & WebUSB Transport Drivers (~10–14h)

#### Files to Create
- **[NEW] `src/lib/printer/types.ts`**: `ThermalTransport` (`"web_bluetooth" | "web_usb"`), `SavedPrinterDevice` (`id`, `name`, `addressOrSerial`, `transport`, `isDefault`, `lastConnectedAt`), `PrinterConnectionState`.
- **[NEW] `src/lib/printer/web-bluetooth.ts`**:
  - `isWebBluetoothSupported(): boolean`
  - `requestBluetoothPrinter()`: Calls `navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: KNOWN_THERMAL_SERVICE_UUIDS })` (covering `000018f0-...`, `0000ffe0-...`, `49535343-...`, `e7810a71-...`).
  - Finds writable GATT characteristic (`writeWithoutResponse` preferred, fallback `write`).
  - `writeChunked(characteristic, bytes, chunkSize = 64, delayMs = 20)`: Sends paced chunks to prevent buffer overflow on budget 58mm printers (`RPP02N`, `MPT-II`).
  - Handles `gattserverdisconnected` event gracefully and exposes `disconnect()`.
- **[NEW] `src/lib/printer/web-usb.ts`**:
  - `isWebUsbSupported(): boolean`
  - `requestUsbPrinter()`: Calls `navigator.usb.requestDevice({ filters: [{ classCode: 7 }] })` (USB Printer Class `0x07`).
  - Claims interface, locates bulk-out endpoint, writes ESC/POS `Uint8Array` via `transferOut(...)`, and exposes clean `disconnect()`.
- **[NEW] `src/components/printer/printer-provider.tsx`**:
  - App-level provider inside `/(protected)/layout.tsx` holding active transport session, saved printers list (`localStorage` + synced `Store.printMode`), `browserFallbackEnabled` flag, and unified `printReceipt(receipt)`:
    1. If direct printer connected → encode ESC/POS & print directly with toast (`Struk dikirim ke RPP02N`).
    2. If direct write fails & `browserFallbackEnabled` → notify cashier and automatically open M3's 58mm Browser Print dialog.
    3. If unsupported browser (Safari/iPadOS) or no paired printer → seamlessly invoke M3's 58mm Browser Print dialog.

---

### M8.3 — Full `13. Pengaturan — Printer Thermal (58mm)` UI & Hardware QA (~8–14h)

#### Files to Modify
- **[MODIFY] `src/app/(protected)/pengaturan/printer/page.tsx`** + **`src/components/settings/printer-settings-workspace.tsx`**:
  - Matches `13. Pengaturan — Printer Thermal (58mm)` in `pos-web.figcraft`:
    - Header: `Printer Thermal (58mm)`, `Muat Ulang` button, `+ Hubungkan Printer` dropdown/modal (`Web Bluetooth (BLE)` / `WebUSB (Kabel)` — disabled with clear tooltip on Safari).
    - Active status card (`#F0FAF8`, `#006A60` 2px border): `Terpilih: RPP02N`, `Terhubung` badge, transport & ID metadata, `Putuskan`, and `Cetak Uji` (sends real ESC/POS calibration print!).
    - `Perangkat Printer Tersimpan` card (`RPP02N` primary pill, `MPT-II 58mm` with `Pilih` button).
    - `Fallback Cetak Browser (58mm)` card with `<Switch>` persisted to `Store.printMode`.
- **[MODIFY] `src/components/pos/receipt-preview-modal.tsx`**: Route `Cetak Struk` through `useThermalPrinter().printReceipt(receipt)` so both `05. Pratinjau Struk` and `06. Pesanan` (`Cetak Ulang Struk`) automatically use the connected 58mm printer or browser fallback.

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun test` passes `escpos-encoder.test.ts` with 100% coverage of control sequences and ASCII sanitization.
- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` pass with 0 errors.

### Manual & Physical Hardware Verification
- [ ] **Chromium + Real 58mm BLE/USB Printer (e.g., RPP02N / MPT-II)**: Pair via `+ Hubungkan Printer`, run `Cetak Uji`, verify clean 32-column output with zero garbled bytes, complete an order on `/kasir/pembayaran` and print directly, disconnect and verify graceful fallback to Browser 58mm Print.
- [ ] **Safari / iPadOS (unsupported Web Bluetooth/USB)**: Verify `/pengaturan/printer` shows a clear non-error compatibility badge and `Cetak Uji` / `Cetak Struk` cleanly trigger M3's 58mm Browser Print dialog.
- [ ] Visually compare `/pengaturan/printer` at `1280×800` against `13. Pengaturan — Printer Thermal (58mm)` in [pos-web.figcraft](../pos-web.figcraft).
