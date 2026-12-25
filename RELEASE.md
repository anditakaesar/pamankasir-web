# Release Notes — Paman Kasir Web

Current app version: **`v2.1.0`** (sourced from `package.json`).

Releases are triggered manually when a `v*.*.*` tag is pushed to GitHub (see `.github/workflows/release.yml`), which runs verification checks, builds and pushes GHCR container images (`runner` and `migrate`), packages the VPS deploy bundle, and creates a GitHub Release.

---

## `v2.1.0` (2026-12-25)

Feature release introducing **Per-Category Menu Ordering**, **Weight-Based Pricing**, **Predefined Store Themes (Light & Dark)**, and **Unpaid Open Bills & Order Voiding**.

### Upgrade Notes & Migrations

Run `bunx prisma migrate deploy` (or `bun run db:migrate` locally) to apply 4 additive, non-destructive migrations:
- `20261225165000_add_menu_item_sort_order` — adds `MenuItem.sortOrder` and composite index `(storeId, categoryId, sortOrder)`.
- `20261225171000_add_weight_based_pricing` — adds `PricingMode` (`UNIT`, `WEIGHT`), `WeightUnit` (`KG`, `ONS_100G`, `GRAM`), `MenuItem.pricingMode`/`weightUnit`, and `OrderItem` weight snapshot fields (`pricingMode`, `weightUnit`, `weightGrams`).
- `20261225180000_add_store_theme` — adds `AppTheme` enum and `Store.theme` (defaults existing stores to `TEAL`).
- `20261225190000_add_open_bills_and_order_void` — makes `Order.paymentMethod` nullable for `OPEN` bills, adds `paidAt` (backfilled for existing `PAID` orders), `voidReason`, `voidedAt`, `voidedById`, `OrderItem.selectedOptionIds`, and idempotently seeds the `orders:void` RBAC permission attached to existing `OWNER` roles.

### Added

- **Per-Category Menu Ordering:**
  - Added `MenuItem.sortOrder`, `PATCH /api/menu-items/reorder`, and grouped per-category display on both POS Register (`/kasir`) and Menu Catalog (`/menu`).
  - Added `@dnd-kit` drag-and-drop and desktop arrow reordering within each category on `/menu`, plus updated `docs/pos-web.figcraft` layouts.
- **Weight-Based Pricing:**
  - Configurable per-item pricing mode (`UNIT` or `WEIGHT`) with selectable billing units (`per kg`, `per 100g / ons`, `per g`), stored internally as exact integer grams (`weightGrams`).
  - Updated POS `VariantPickerModal` with `kg`/`g` unit toggle, decimal input, quick-weight preset chips, live price preview, flat-per-line variant deltas, and separate weigh-in cart lines with 1-tap remove.
  - Authoritative server-side weight validation and recalculation in `/api/orders`, plus weight display across Order History, 32-column 58mm thermal receipts, and WhatsApp summaries.
- **Predefined Store Themes (Light & Dark):**
  - Added 6 curated F&B/retail palettes (**Light:** Paman Teal, Espresso, Matcha, Terracotta; **Dark:** Midnight Teal, Obsidian Amber) via CSS semantic tokens (`[data-theme="..."]`) and `--color-primary-tint`.
  - Store-wide persistence (`Store.theme`) synced to the `paman-kasir-theme` cookie for flash-free SSR rendering and dynamic `themeColor` viewport metadata.
  - Added dedicated **Settings → Appearance (`/pengaturan/tampilan`)** page (`settings:store`) with mini POS visual swatch cards, instant live preview, and Save/Reset controls; 58mm thermal receipt previews remain white paper with dark ink.
- **Unpaid Open Bills & Order Voiding:**
  - Cashiers can save unpaid `OPEN` bills from `/kasir` (requiring a customer/table label such as `Meja 4`), immediately clearing the cart for the next customer.
  - Added status filter chips (`Semua`, `Belum Lunas (N)`, `Lunas`, `Batal`) in `/pesanan` with live `openCount` badge (keeping all `OPEN` bills visible across dates), plus **Bayar Sekarang** (`/kasir/pembayaran?orderId=`), **Edit di Kasir** (`/kasir?editOrderId=`), **Cetak Bill (`BELUM LUNAS`)**, and WhatsApp sharing.
  - Added `GET`/`PATCH /api/orders/[id]`, `POST /api/orders/[id]/pay` (atomic settlement with optional updated items), and `POST /api/orders/[id]/void` (`pos:access` for `OPEN` bills; new `orders:void` RBAC permission + required reason for `PAID` orders), with full audit trail (`voidReason`, `voidedAt`, `voidedById`) and `PAID`-only KPI exclusion.
- **Tests:** Expanded unit test suite to **143 pass, 0 fail** (3,274 assertions across 20 files), covering weight helpers, pricing, receipts, WhatsApp formatting, theme registry, settings schemas, Open Bills/Void schemas, and ID/EN i18n parity.

---

## `v2.0.2` (2026-12-25)

Bug-fix release addressing drawer/modal input focus loss, duplicate login password reveal icons on Firefox-based browsers, and release tag/version verification.

### Fixed

- **Overlay input focus loss (`/admin/stores` and all drawers/modals):** Stabilized `onClose` via ref inside `SlideOverDrawer` and `Modal` so the overlay/focus `useEffect` only depends on `[open]` instead of tearing down and stealing focus on every keystroke when parents pass inline `onClose` callbacks.
- **Duplicate password reveal icons on Login (`/masuk`):** Removed the custom show/hide password toggle button (`auth.showPassword` / `auth.hidePassword`) from `LoginForm` so browsers with native inline reveal controls (including Firefox-based browsers with `layout.forms.reveal-password-button.enabled`) do not render two eye icons.
- **Version mismatch & release guard:** Bumped `package.json` from `2.0.0` to `2.0.2` (fixing the stale `v2.0.0` UI label shipped in `v2.0.1`) and added a `Verify tag matches package.json version` check to the `verify` job in `.github/workflows/release.yml`.

---

## `v2.0.1` (2026-12-25)

Container runtime hotfix for Prisma OpenSSL detection in production Docker builds.

### Fixed

- **Dockerfile `runner` stage OpenSSL detection:** Installed `openssl` (`libssl3`) in the `node:22-bookworm-slim` runner image so Prisma Client resolves the bundled `debian-openssl-3.0.x` query engine instead of falling back to `debian-openssl-1.1.x`. _(Note: `package.json` remained `2.0.0` in tag `v2.0.1`; fixed in `v2.0.2`.)_

---

## `v2.0.0` (2026-12-25)

Major release introducing **Multi-Tenant SaaS & Store-Scoped RBAC (Milestone 9)** and resolving **every open finding** in the `2026-12-25` security, disparity, and bug audit (**0 Critical, 0 High, 0 Medium, 0 Low**).

### Breaking Changes & Upgrade Notes

- **Multi-tenant RBAC schema migration (`20261225024203_multi_tenant_rbac`):** Replaces `enum UserRole`, `User.role`, and `User.storeId` with 5 store-scoped RBAC tables (`Permission`, `Role`, `RolePermission`, `StoreMembership` with `userId @unique`, and `UserStoreRole` with composite FKs). Back up PostgreSQL before deploying; pre-M9 JWT sessions are invalidated automatically on upgrade.
- **Additional FK index migrations:** Run `bunx prisma migrate deploy` to apply `20261225102500_add_order_fk_indexes` and `20261225103500_add_remaining_fk_indexes`.
- **Legacy `/sales` route removed:** Removed unused `src/app/(protected)/sales/page.tsx` redirect and `route-stub.tsx`.
- **Production seed & session defaults:** `prisma/seed.ts` requires `SEED_SUPERADMIN_PASSWORD` and `SEED_OWNER_PASSWORD` (min 8 chars) in production; `rememberMe` on `/masuk` now defaults to unchecked (`12h` session unless opted into `30d`).
- **Reverse proxy update:** Reload/restart Caddy after deploying to apply `request_body { max_size 6MB }` and baseline HTTP security headers. See [docs/deployment.md](docs/deployment.md) for full `v1.0.x → v2.0.0` upgrade steps.

### Added

- **Multi-Tenant SaaS & Store-Scoped RBAC (Milestone 9):**
  - Canonical 10-permission catalog (`pos:access`, `orders:read`, `menu:read`, `menu:toggle_status`, `menu:manage`, `settings:printer`, `settings:charges`, `settings:store`, `members:manage`, `roles:manage`), `Store.isActive`, `User.isSuperAdmin`, and `User.isActive`.
  - Live PostgreSQL session/permission verification in `src/lib/auth-guard.ts` (memoized via `React.cache()`), isolating Platform Super Admin (`/admin/*`) from store operational routes and immediately reflecting suspensions or permission changes.
  - Platform Super Admin Console (`/admin/stores`, `/admin/users`, `/admin/roles`) with store creation (atomic default roles + initial Owner), suspension/reactivation, store metadata editing, user management (distinct platform vs store status toggles), and role management.
  - Store Team & Roles Settings (`/pengaturan/pengguna`, `/pengaturan/peran`) scoped strictly to `session.storeId`, with last-active-Owner protection, system-role protection (including rename lock), and strict non-Owner anti-escalation guards.
  - Dedicated `PATCH /api/menu-items/[id]/status` endpoint (`menu:toggle_status` or `menu:manage`), permission-filtered navigation & dynamic Settings redirect, in-shell 403 `AccessDenied`, and zero-permission `/no-access` landing page.
  - Full Indonesian (`ID`) and English (`EN`) translations and expanded unit tests (`121 pass, 0 fail`).
- **Security Hardening & Infrastructure:**
  - Bounded in-memory rate limiters (`src/lib/security/rate-limit.ts`) for login (IP `20/15m` + `(ip, email)` `5/15m` progressive lockout) and menu image uploads (`30/10m` per store, `429` + `Retry-After`).
  - Central same-origin CSRF gate (`src/lib/security/csrf.ts`) in `src/proxy.ts` for all mutating `/api/**` routes.
  - Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS & `-Server` in `Caddyfile`; `poweredByHeader: false` in `next.config.ts`).
  - Hardened menu image uploads: `Caddyfile` `6MB` body cap, `Content-Length` pre-check + bounded stream reader, strict Sharp pixel/page/dimension limits (`25 MP`, `10,000px`, static single-page), and configurable per-store disk quota (`MAX_STORE_UPLOAD_BYTES`, default `200 MB`).
  - `Dockerfile` `migrate` stage now copies `src/lib/rbac/permissions.ts` and runs `bunx prisma generate` explicitly; `5s` in-memory cache added to `/api/health`; updated `README.md` (`PostgreSQL 18`), `docs/deployment.md`, and `.env.prod.example`.

### Fixed

- **RBAC & Data Integrity:** Closed non-Owner role-assignment privilege escalation in API & UI; serialized last-active-Owner and catalog/role checks inside `$transaction` with `Store` row locking (`FOR UPDATE`); returned `409 Conflict` when deleting roles with assigned users; enforced `roleIds` `.min(1)` on member edits; distinguished _Platform Suspended_ vs _Store Inactive_ badges; added `src/lib/db/prisma-errors.ts` (`P2025 → 404`, `P2002`/`P2003 → 409`); guarded `orders/route.ts` `orderNumber` collisions; prevented `seed.ts` from rewinding `lastOrderSeq` or reassigning existing cross-store/superadmin users.
- **Auth & API Safety:** Capped login passwords at `128` chars; equalized missing/inactive login timing with a dummy Argon2id check; trimmed emails before `z.email()`; hardened `sanitizeCallbackUrl`; validated cursor `storeId` ownership and empty query params in `GET /api/orders`; deduplicated `STORE_PROTECTED_PREFIXES` between `auth.config.ts` and `proxy.ts`.
- **Checkout, Pricing & Uploads:** Enforced `MAX_INT4` (`2,147,483,647`) and `MAX_OPEN_CHARGE_ENTRIES` (`50`) bounds while keeping 100% discounts (`Rp 0` `PAID`) valid; clamped `PERCENTAGE` charges to `0..100`; preserved `idempotencyKeyRef` on `5xx` responses; blocked editing missing/deactivated cart items to prevent silent variant stripping; validated menu forms before uploading and cleared `pendingFile` on upload success; verified zero remaining references before deleting shared menu images; updated `charges` routes to revalidate `/kasir` layout and `/pengaturan`.
- **Validation, Receipts & UI/A11y:** Rejected `CUSTOM` `minSelect > options.length`, duplicate variant option IDs, and oversized `imageUrl`; capped `formatIntegerInput` digits; added matching `maxLength` attributes and Zod pre-checks across POS, menu, and M9 drawers; sanitized receipt control characters, switched to code-point-aware slicing, and added `VOID` receipt banner support; updated percentage charge labels to `"setelah diskon"` / `"after discount"`; isolated `CartProvider` by `storeId`; added overlay stack (`Escape` closes topmost only) with focus trap and restoration in `Modal`/`SlideOverDrawer`; replaced `window.confirm` with `<Modal>`; added `ariaLabel` props on custom-header modals; prevented short-viewport crushing in `OrderTicketPanel`; fixed `Urutan #N` duplication, `totalLines` in store profile receipt preview, `toast.tsx` IDs/timer cleanup, `orders-history-workspace` stale error toast & load-more abort, `min-h-11` touch targets, `use-media-query` legacy fallback, `format.ts`/`wib-date.ts` guards, and remaining EN i18n strings.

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
