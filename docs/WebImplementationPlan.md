# Paman Kasir Web — Main Implementation Plan

## Goal Description

Implement the **Paman Kasir Web & Tablet POS** designed in [pos-web.figcraft](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/pos-web.figcraft) (see [PosWebDesignPlan.md](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/PosWebDesignPlan.md)) inside this Next.js 16 + React 19 + Tailwind CSS v4 + Bun workspace (`src/`).

Scoped for **1 mid-level fullstack developer** using a pragmatic **2-phase delivery plan** that ships **58mm Browser Print** first and defers direct Web Bluetooth / WebUSB ESC/POS hardware printing to Phase 2:

- **Phase 1 — Cashier MVP (~180–220 work-hours / ~5–6 weeks):** Online-first fullstack POS backed by **PostgreSQL + Prisma ORM + Auth.js (NextAuth v5)**, **58mm Browser Print (`window.print()` + `@page` 58mm CSS)**, local-disk `StorageProvider` (`sharp` WebP resize), and all core register, payment, order history, menu, and store/charge CRUD flows.
- **Phase 2 — v1.6.0 Extras & Hardware (~70–100 work-hours / ~2–3 weeks):** Register List View (`02b`), WhatsApp Web sharing & templates (`14`), full ID/EN i18n + EULA/AGPLv3 (`15`), Tablet Portrait polish (`17`, `18`), and optional **Web Bluetooth / WebUSB ESC/POS 58mm** direct printing (`13`).

> **Note:** Each milestone below is intended to be expanded into its own detailed milestone implementation plan (e.g., under `docs/milestones/M1-foundation-auth-shell.md`) before execution.

---

## Architecture & Tech Stack Decisions

| Layer                  | Choice                                                                                           | Rationale                                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Framework**          | Next.js 16.5 (App Router, Turbopack), React 19, TypeScript 5, Bun 1.4                            | Already initialized in [package.json](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/package.json)                |
| **Styling**            | Tailwind CSS v4 (`@theme` M3 Teal `#006A60` tokens, `Inter` + monospace)                         | Matches Page 1 tokens in [pos-web.figcraft](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/pos-web.figcraft) |
| **Database & ORM**     | PostgreSQL 16 + **Prisma ORM**                                                                   | Schema-first migrations, strong typing, conventional workflow for a mid-level dev                                                    |
| **Authentication**     | **Auth.js (NextAuth v5)** — Credentials (Email/Password + `bcryptjs`/`argon2`) + Google OAuth    | Matches `01. Masuk` Email/Password + `Lanjutkan dengan Google`                                                                       |
| **Tenancy & Roles**    | 1 User = 1 Store in Phase 1; `storeId` + `UserRole` (`OWNER \| CASHIER`) in Prisma from Day 1    | Zero RBAC overhead in Phase 1 while avoiding schema rewrites for multi-staff/multi-outlet later                                      |
| **Image Storage**      | Local disk / Docker volume behind `StorageProvider` interface + `sharp` (WebP resize/strip EXIF) | Zero external cloud dependency in Phase 1; swappable to Cloudflare R2 / S3 later                                                     |
| **Printing (Phase 1)** | **58mm Browser Print** (`window.print()` + `@page { size: 58mm auto; }` + 32-col formatter)      | Works across all browsers including iPadOS Safari; defers Web Bluetooth/USB ESC/POS risk to Phase 2                                  |
| **Validation & Forms** | `zod` (shared client/server schemas) + Server Actions / Route Handlers                           | Prevents client-side price tampering; enforces IDR integer math (`Int` in Rupiah)                                                    |

---

## Core Prisma Data Model (Phase 1 Baseline)

```mermaid
erDiagram
  Store ||--o{ User : employs
  Store ||--o{ Category : owns
  Store ||--o{ MenuItem : sells
  Store ||--o{ VariantGroup : defines
  Store ||--o{ AdditionalCharge : configures
  Store ||--o{ Order : records
  Category ||--o{ MenuItem : groups
  VariantGroup ||--o{ VariantOption : contains
  MenuItem }o--o{ VariantGroup : attaches
  Order ||--o{ OrderItem : includes
  Order ||--o{ OrderCharge : applies
```

Key modeling conventions to enforce from Day 1:

- **Currency as integer IDR (`Int`)**: Store all prices, discounts, tax/service amounts, cash received, and change as whole Rupiah integers (never floats).
- **Immutable order snapshots**: `OrderItem` stores `itemName`, `unitPrice`, `variantSummary`, `itemNote`, `qty`, and `lineTotal` as snapshots so later menu price edits never mutate historical receipts in `06. Pesanan`.
- **Per-store sequential order number**: Atomic transaction incrementing `Store.lastOrderSeq` to produce `#ORD-001`, `#ORD-002`, etc.
- **Forward-compatible store settings**: Include `whatsappTemplate`, `whatsappChannel`, `language` (`id` | `en`), and `printMode` (`browser_58mm` | `web_bluetooth`) on `Store` from Day 1 so Phase 2 needs zero breaking migrations.

---

## Milestone Roadmap & Tracking

| Milestone                                           | Phase          | Target Screens                      | Est. Hours | Status  | Detailed Plan                                                                         |
| --------------------------------------------------- | -------------- | ----------------------------------- | ---------- | ------- | ------------------------------------------------------------------------------------- |
| **M1: Foundation, Prisma Schema, Auth & App Shell** | Phase 1        | Page 1, `01`, `16`                  | 32–38h     | Planned | [M1-foundation-auth-shell.md](milestones/M1-foundation-auth-shell.md)                 |
| **M2: Core POS Register & Variant Selection**       | Phase 1        | `02`, `03`                          | 38–46h     | Planned | [M2-core-pos-register.md](milestones/M2-core-pos-register.md)                         |
| **M3: Checkout, 58mm Browser Print & Orders**       | Phase 1        | `04`, `05`, `06`                    | 32–40h     | Planned | [M3-checkout-print-orders.md](milestones/M3-checkout-print-orders.md)                 |
| **M4: Menu, Categories & Variants Backoffice**      | Phase 1        | `07`, `08`, `09`, `10`              | 40–50h     | Planned | [M4-menu-categories-variants.md](milestones/M4-menu-categories-variants.md)           |
| **M5: Settings Core, Tablet QA & Deploy**           | Phase 1        | `11`, `12`, `13` (Browser)          | 34–44h     | Planned | [M5-settings-qa-deploy.md](milestones/M5-settings-qa-deploy.md)                       |
| **M5b: Mobile Web Styling (390×844)**               | Phase 1.5      | Page 4 `M01`–`M20` (Phase 1 subset) | 44–56h     | Planned | [M5b-mobile-web.md](milestones/M5b-mobile-web.md)                                     |
| **M6: List View, WhatsApp Templates & i18n/Legal**  | Phase 2        | `02b`, `14`, `15`                   | 28–38h     | Planned | [M6-list-view-whatsapp-i18n-legal.md](milestones/M6-list-view-whatsapp-i18n-legal.md) |
| **M7: Tablet Portrait Polish**                      | Phase 2        | `17`, `18`                          | 20–26h     | Planned | [M7-tablet-portrait-polish.md](milestones/M7-tablet-portrait-polish.md)               |
| **M8: Direct Web Bluetooth / WebUSB ESC/POS 58mm**  | Phase 2 (Opt.) | `13` (BT/USB)                       | 24–36h     | Planned | [M8-web-bluetooth-usb-escpos.md](milestones/M8-web-bluetooth-usb-escpos.md)           |
| **M9: Multi-Tenant SaaS & Store-Scoped RBAC**       | Phase 3        | `/admin/*`, `/pengaturan/pengguna`, `/pengaturan/peran` | 40–56h     | Planned | [M9-multi-tenant-rbac.md](milestones/M9-multi-tenant-rbac.md)                         |

---

## Phase 1 — Cashier MVP (~180–220h / ~5–6 Weeks)

### M1: Foundation, Prisma Schema, Auth & App Shell (~32–38h)

- **Infra & DB**: `docker-compose.yml` (PostgreSQL 16), Prisma schema + initial migration + realistic `Kopi & Co.` seed script (3 categories, 9 menu items, 3 variant groups, 4 charges, sample orders).
- **Design System**: Configure [globals.css](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/src/app/globals.css) with M3 Teal `@theme` tokens (`#006A60`, `#CCFBF1`, `#D1E8E4`, `#F6F8F8`, `#15803D`, `#BA1A1A`), load `Inter` & monospace font via `next/font`, and build core UI primitives (`Button`, `Chip`, `Switch`, `Input`, `QtyStepper`, `Modal`, `SlideOverDrawer`, `Badge`, `Toast`).
- **Auth (`01. Masuk`, `16. Masuk Portrait`)**: Auth.js v5 setup with Credentials + Google SSO, middleware protecting `/(protected)/*`, auto-provisioning default `Store` on first sign-up, and Bahasa Indonesia login UI.
- **App Shell**: Responsive `88px` `NavRail` (`Kasir`, `Pesanan`, `Menu`, `Pengaturan`, `Keluar`) and `240px` `SettingsSidebar` (`Profil Toko`, `Biaya Tambahan`, `Printer 58mm`, `Template WhatsApp`, `Bahasa & Legal`).

### M2: Core POS Register & Variant Selection (~38–46h)

- **Catalog (`02. Kasir`)**: Server-fetched active menu items + client search & category chip filtering, 3-column responsive grid using `Card/Product` (`Default` and `Selected` states with teal border, qty badge, inline `−`/`+`).
- **Variant Modal (`03. Kasir — Pilih Varian`)**: Enforce `OPTIONAL_SINGLE (0–1)`, `REQUIRED_SINGLE (1)`, `MULTIPLE (0+)`, and `CUSTOM` selection rules; omit `(+Rp 0)` on free options; live unit/total calculation; leading note icon on `Catatan Item (Opsional)`; qty stepper.
- **Order Ticket (`400px` right panel)**: `Makan di Tempat / Bawa Pulang`, compact `Nama Pelanggan` & `Catatan Pesanan`, `Row/TicketItem` list (tap to re-edit variant), compact `Diskon (Opsional)`, dynamic `Biaya Tambahan` toggle chips (`PB1 10%`, `Layanan 5%`, open `Ongkir`), live Subtotal/Charges/Total calculation, and `Lanjut Bayar`.

### M3: Checkout, 58mm Browser Print & Order History (~32–40h)

- **Payment (`04. Pembayaran`)**: 2-column checkout with left order summary, `Pratinjau Struk` (with printer icon), left-aligned `Total Tagihan` + live `Kembalian`, `Tunai / QRIS / Kartu`, quick cash chips (`Uang Pas`, rounded denominations), touch numeric keypad (`7–9`, `4–6`, `1–3`, `000`, `0`, `⌫`), and atomic `POST /api/orders` (server-side total verification + idempotency key).
- **58mm Thermal Receipt (`05. Pembayaran — Pratinjau Struk`)**: Shared 32-column monospace receipt formatter (`*** BELUM LUNAS ***` pre-payment vs settled post-payment) rendered inside the centered modal + dedicated `@media print` CSS (`@page { size: 58mm auto; margin: 0; }`) for instant 58mm thermal printing via browser print dialog.
- **Orders (`06. Pesanan`)**: WIB (`Asia/Jakarta`) daily KPI strip (`Total Penjualan`, `Transaksi Selesai`, `Rata-rata Order`), search + order-type/payment filters, paginated master list, right `460px` receipt detail pane, and `Cetak Ulang Struk`.

### M4: Menu, Categories & Variants Backoffice (~40–50h)

- **Daftar Menu (`07`)**: Unified `Menu` sub-tabs (`Daftar Menu | Kategori | Varian`), structured catalog table, search + category filter, optimistic `Aktif di Kasir` switch.
- **Ubah Menu (`08`)**: `460px` slide-over drawer, `StorageProvider` upload route (`POST /api/uploads/menu-image`, `sharp` resize to `512×512` WebP, MIME/size validation), category & variant group linking, active switch, delete confirmation.
- **Kategori (`09`)**: Reorderable category list (drag-and-drop updating `sortOrder`), search, and `460px` Add/Edit Category drawer with linked menu preview.
- **Varian (`10`)**: Variant group cards (omitting `(+Rp 0)` on free pills) and `460px` Add/Edit Variant drawer with 2×2 `Aturan Pilihan` chips and dynamic `+Rp` option rows.

### M5: Settings Core, Tablet QA & Production Deploy (~34–44h)

- **Profil Toko (`11`)**: Store profile CRUD (`Nama Toko`, `Alamat`, `No. Telepon`) with live Kasir header & 58mm receipt header previews.
- **Biaya Tambahan (`12`)**: Charge list (all 4 rules, no per-card delete buttons) + `460px` Add/Edit Charge drawer (`Persentase (%)`, `Nominal Tetap (Rp)`, `Nominal Bebas (Rp)`, `%` prefix, `Terapkan Otomatis` + `Aktif` toggle cards).
- **Printer 58mm (`13`, Phase 1 scope)**: Browser 58mm Print configuration card (`58mm / 32 kolom`, `Cetak Uji` triggering a real 58mm test print) + clear "Web Bluetooth / USB (Segera Hadir)" placeholder card.
- **QA & Deployment**: Touch/keyboard verification on tablet viewports, error/empty/loading states, `Dockerfile` + `docker-compose.prod.yml` (persistent Postgres & uploads volumes + HTTPS reverse proxy).

---

## Phase 1.5 — Mobile Web (~44–56h / ~1.5 Weeks)

### M5b: Mobile Web Styling (390×844) (~44–56h)

- **Scope**: Restyle all Phase 1 screens for phones (`< 768px`, Tailwind `< md`) following Page 4 `4. Mobile Web (390×844)` of [pos-web.figcraft](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/pos-web.figcraft); tablet & desktop layouts unchanged; Phase 2 controls (`M02b` list toggle, WhatsApp buttons, Bluetooth pairing, `M21`–`M24`) hidden.
- **Shell**: 4-tab `BottomNav-Mobile`, `TopBar-Mobile`, sticky mobile action bar, `Modal` bottom-sheet and `SlideOverDrawer` full-screen variants, safe-area insets, 16px inputs.
- **Flows**: Cart sheet (`M04`) → full-screen Detail Pesanan (`M05`) → single-column payment with phone number keypad (`M06`); full-screen order detail (`M09`) and editors (`M11`, `M15`, `M19`); new `/pengaturan` hub (`M16`) with `Keluar`.

---

## Phase 2 — v1.6.0 Extras & Direct Thermal Hardware (~70–100h / ~2–3 Weeks)

### M6: List View, WhatsApp Templates & i18n/Legal (~28–38h)

- **List View (`02b. Kasir — Tampilan Daftar`)**: Grid/List view toggle persisted in `localStorage`, horizontal product rows with inline steppers.
- **WhatsApp Sharing (`14. Pengaturan — Template WhatsApp`)**: Template editor + live chat-bubble preview; wire `WhatsApp` icon button on `02. Kasir` and `Bagikan via WhatsApp` on `05. Pratinjau Struk` (`https://wa.me/?text=...` + clipboard copy fallback).
- **Bahasa & Legal (`15. Pengaturan — Bahasa & Legal`)**: Full `Bahasa Indonesia` / `English` dictionary switcher + tabbed `EULA` and `Lisensi (GNU AGPLv3)` document reader.

### M7: Tablet Portrait Polish (~20–26h)

- Responsive portrait layouts (`768×1024`) for `17. Kasir (Tablet Portrait)` (2-column grid + sticky bottom split CTA `Detail Pesanan (3) | Rp ... →`) and `18. Kasir — Drawer Pesanan` (`420px` slide-over drawer), plus real-device testing on Android tablets & iPad.

### M8: Direct Web Bluetooth / WebUSB ESC/POS 58mm (~24–36h, Optional)

- ESC/POS command builder (init, align, bold, 32-col line wrapping, feed & cut) over Web Bluetooth GATT (`0x18F0` / serial profile) and WebUSB for Chromium browsers.
- Upgrade `13. Pengaturan — Printer Thermal (58mm)` with live device discovery, saved device metadata, `Putuskan`, `Cetak Uji`, and automatic fallback to Browser 58mm Print on Safari/iPadOS.

---

## Phase 3 — Multi-Tenant SaaS & RBAC (~40–56h / ~1.5–2 Weeks)

### M9: Multi-Tenant SaaS & Store-Scoped RBAC (~40–56h)

- **Schema & Seed**: 5-table store-scoped RBAC (`Permission`, `Role`, `RolePermission`, `StoreMembership`, `UserStoreRole`) with single-store-per-account enforcement (`StoreMembership.userId @unique`), cross-store composite FKs, `User.isSuperAdmin`, expand → backfill → contract migration, and updated seed.
- **Auth & Enforcement**: Live DB permission resolution in `auth-guard.ts`, permission gates across all existing pages and API routes (including `menu:toggle_status`), and permission-aware navigation/actions.
- **Super Admin Console (`/admin`)**: Strictly scoped to **Store, User, and Role** domains — create stores with at least 1 initial Owner (`name`, `email`, `password`), manage users and roles, with zero operational access to POS/orders/menu.
- **Store Team & Roles (`/pengaturan/pengguna`, `/pengaturan/peran`)**: Owner UI to onboard staff (`name`, `email`, `password`), assign roles, and configure custom store roles & permissions with last-owner protection.

---

## Verification Standards (Applied per Milestone)

- `bun run typecheck` (`tsc --noEmit`) — zero TypeScript errors.
- `bun run lint` (`eslint`) & `bun run format:check` (`prettier --check .`) — zero lint/formatting issues.
- `bun test` — unit tests for IDR pricing/discount/PB1/service/change calculator, variant selection rule validator, and 32-column 58mm receipt formatter.
- `bun run build` — clean Next.js production build.
- Manual walkthrough at `1280×800` (Landscape), `768×1024` (Portrait), and `390×844` (Mobile, from M5b) verifying `44px+` touch targets and 58mm browser print preview.
