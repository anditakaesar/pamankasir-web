# Release Notes — Paman Kasir Web

Current app version: **`v1.0.0`** (sourced from `package.json`).

Releases are triggered manually when a `v*.*.*` tag is pushed to GitHub (see `.github/workflows/release.yml`), which runs verification checks, builds and pushes GHCR container images (`runner` and `migrate`), packages the VPS deploy bundle, and creates a GitHub Release.

---

## `v1.0.0` (2026-12-24)

First full production-ready release covering Mobile Web, Register List View, WhatsApp Sharing, ID/EN Localization, Legal Pages, Tablet Portrait Polish, and Direct 58mm Thermal Printing (Web Bluetooth & WebUSB ESC/POS).

### Added

- **Direct 58mm ESC/POS Thermal Printing (Milestone 8):**
  - Pure 32-column ESC/POS encoder (`src/lib/printer/escpos-encoder.ts`) with strict 7-bit ASCII sanitization, `INIT`/`FEED_3`, optional partial cut, and `DLE EOT` status decoding (`cover_open`, `paper_out`, `offline`, `printer_error`).
  - Web Bluetooth (BLE GATT) and WebUSB (`classCode: 7`) transport drivers with `writeValueWithResponse` preference, adaptive chunking (`64B → 20B` BLE, `512B → 64B` WebUSB), wake-up/drain delays, and best-effort non-blocking `DLE EOT` status pre-checks.
  - App-level `PrinterProvider` with persistent connection state, serialized write queue, safe disconnect draining, saved printer list (`localStorage`), and `PATCH /api/store/print-mode` synced to `Store.printMode`.
  - Updated `/pengaturan/printer` matching FigCraft `13` (desktop/tablet) and `M20` (mobile), with `Connect Printer` picker, `Saved Printer Devices`, `Browser Print Fallback (58mm)` toggle, and a collapsible Browser Print guide + 32-column calibration strip preview.
  - Routed `ReceiptPreviewModal` (`Cetak Struk` / reprint) through `useThermalPrinter().printReceipt(...)` with seamless 58mm Browser Print fallback on Safari/iPadOS or disconnected devices.
  - Verified on physical 58mm BLE thermal printer via Android Chrome (`next dev --experimental-https`).
- **Tablet Portrait Polish (`768px–1023px`, Milestone 7):**
  - Dedicated `PortraitStickyCartBar` (`52px` pill split CTA + truncated summary + delete action) and unified single-header `Order Ticket` drawer matching FigCraft `17`–`18`.
  - Collapsed-by-default expandable `Order Summary` accordion on `/kasir/pembayaran` keeping the 4×3 numeric keypad and confirm CTA above the fold.
  - Card-list view below `lg` (`< 1024px`) on `/menu`, `440px` order detail drawer, selected `ProductCard` `#f0faf8` tint, `touch-action: manipulation`, `44px+` touch targets, and auto-closing portrait drawers on rotate to `lg+`.
- **List View, WhatsApp Sharing, i18n & Legal Pages (Milestone 6):**
  - Register List View (`02b`) toggle alongside Grid View.
  - WhatsApp template & channel settings (`/pengaturan/whatsapp`) and plain-text mobile-format order sharing from Register, Receipt Preview, and Order History.
  - Full Indonesian (`ID`) and English (`EN`) localization backed by `Store.language` and `paman-kasir-lang` cookie, with ID/EN key-parity unit tests.
  - `Bahasa & Legal` settings page with separate new-tab links to public `/legal/eula` and `/legal/agplv3`.
- **Mobile Web (`< 768px`, Milestone 5b):**
  - Responsive app shell with 4-tab bottom navigation (`BottomNav`), safe-area utilities (`pt-safe`, `pb-safe`), `MobileTopBar`, `MobileActionBar`, and sheet/fullscreen variants for `Modal` and `SlideOverDrawer`.
  - Mobile Register (`Kasir`) flow with compact 2-column catalog cards, cart summary bar (hidden when empty on mobile only), `MobileCartSheet`, and full-screen order details with stacked customer name, discount, and note rows.
  - Mobile Checkout (`Pembayaran`) using the native phone numeric keypad with live formatted Rupiah readout and `Kembalian`/`Kekurangan` feedback; disabled WhatsApp button hidden below `md`.
  - Mobile Order History (`Pesanan`) with date-picker bottom sheet, compact KPI formatting (`rb`/`jt`), single scrollable combinable filter chip row, card list, and full-screen order detail view.
  - Mobile Menu Backoffice (`Menu`, `Kategori`, `Varian`) with 3-tab segmented navigation, card list with optimistic active toggles, touch drag-and-drop category reordering, and mobile-optimized edit drawers/sheets.
  - Mobile Settings Hub (`Pengaturan`, reflecting live `Store.printMode`), mobile sub-pages, and mobile `/masuk` hero login layout.
- **Local Network Deployment:** Automatic local IPv4 `allowedDevOrigins` detection in `next.config.ts` and fallback formatting utilities for non-HTTPS local access.
- **Dynamic App Version:** Centralized version loading from `package.json` via `next.config.ts` (`NEXT_PUBLIC_APP_VERSION`) and `src/lib/version.ts`, replacing hardcoded `v1.6.0` UI labels.
- **Documentation:** Added initial codebase security & parity audit report (`docs/audit-report.md`).

### Fixed

- Resolved SSR hydration mismatch on `[data-print-receipt]` portals using `useSyncExternalStore` (audit item #5) in `printer-settings-workspace.tsx` and `receipt-preview-modal.tsx`.
- Removed duplicate `+` icon/label on the mobile `Connect New Printer` button and ensured the bottom `Test Print` button spans full width when disconnected.
- Fixed touch target sizing (`>= 44px`) on login password toggle and orders history filter controls.

---

## `v0.1.0` — Phase 1 MVP (2026-12-24)

### Added

- **M1 — Foundation, Auth & App Shell:** Next.js 16 + Prisma + PostgreSQL schema, Auth.js v5 (Credentials login with Argon2), protected route middleware, `NavRail` shell, and shared UI primitives.
- **M2 — Core POS Register:** Category/search catalog grid, variant selection modal, order ticket panel with discounts, notes, and configurable charges.
- **M3 — Checkout, 58mm Print & Order History:** Multi-method checkout (`Tunai`, `QRIS`, `Kartu`) with touch numeric keypad, 58mm browser receipt preview/print, and master-detail order history.
- **M4 — Menu Backoffice:** Full CRUD for menu items (with local-disk image upload via `sharp`), sortable categories (`@dnd-kit`), and variant groups/options.
- **M5 — Settings Core & Production Deploy:** Store profile editor with live receipt/header preview, additional charges rules, 58mm browser test print, health endpoint (`/api/health`), `Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`, `docs/deployment.md`, and GitHub Actions GHCR release workflow.

### Fixed

- Anchored `/storage/` in `.gitignore` so `src/lib/storage` is properly tracked in git.
- Ensured `public/` directory exists in `Dockerfile` during production builds.
