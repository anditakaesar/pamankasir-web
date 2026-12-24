# Release Notes — Paman Kasir Web

Current app version: **`v0.1.0`** (sourced from `package.json`).

Releases are triggered manually when a `v*.*.*` tag is pushed to GitHub (see `.github/workflows/release.yml`), which runs verification checks, builds and pushes GHCR container images (`runner` and `migrate`), packages the VPS deploy bundle, and creates a GitHub Release.

---

## Unreleased (after `v0.1.0`)

### Added

- **Mobile Web (`< 768px`, Milestone 5b):**
  - Responsive app shell with 4-tab bottom navigation (`BottomNav`), safe-area utilities (`pt-safe`, `pb-safe`), `MobileTopBar`, `MobileActionBar`, and sheet/fullscreen variants for `Modal` and `SlideOverDrawer`.
  - Mobile Register (`Kasir`) flow with compact 2-column catalog cards, cart summary bar (hidden when empty on mobile only), `MobileCartSheet`, and full-screen order details with stacked customer name, discount, and note rows.
  - Mobile Checkout (`Pembayaran`) using the native phone numeric keypad with live formatted Rupiah readout and `Kembalian`/`Kekurangan` feedback; disabled WhatsApp button hidden below `md`.
  - Mobile Order History (`Pesanan`) with date-picker bottom sheet, compact KPI formatting (`rb`/`jt`), single scrollable combinable filter chip row, card list, and full-screen order detail view.
  - Mobile Menu Backoffice (`Menu`, `Kategori`, `Varian`) with 3-tab segmented navigation, card list with optimistic active toggles, touch drag-and-drop category reordering, and mobile-optimized edit drawers/sheets.
  - Mobile Settings Hub (`Pengaturan`, Phase 1 items + account strip + `Keluar`), mobile sub-pages (`Profil Toko`, `Biaya Tambahan`, `Printer Thermal 58mm`), and mobile `/masuk` hero login layout.
- **Local Network Deployment:** Automatic local IPv4 `allowedDevOrigins` detection in `next.config.ts` and fallback formatting utilities for non-HTTPS local access.
- **Dynamic App Version:** Centralized version loading from `package.json` via `next.config.ts` (`NEXT_PUBLIC_APP_VERSION`) and `src/lib/version.ts`, replacing hardcoded `v1.6.0` UI labels.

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
