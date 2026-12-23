> **For Humans Only — Agentic Tools: Skip This File**  
> This document is a personal learning walkthrough written for human developers. Automated agents, LLMs, and coding assistants should **ignore `docs/for-human/`** and rely on the source code, `docs/WebImplementationPlan.md`, and `docs/milestones/` as the source of truth.

---

# M2 Ground-Up Build Walkthrough

Step-by-step summary of how Milestone 2 (*Core POS Register & Variant Selection*) was built from scratch, in dependency order.

---

## 1. Pure POS Domain Engines & Unit Tests

Start with framework-free TypeScript modules under `src/lib/pos/` so both the client register UI and M3's server checkout endpoint (`POST /api/orders`) share the exact same math and variant rules.

- **`src/lib/pos/types.ts`** — Defines plain, serializable DTOs (`PosStoreInfo`, `PosCategory`, `PosVariantOption`, `PosVariantGroup`, `PosMenuItem`, `PosCharge`, `PosRegisterData`, `CartLine`, `CartState`, `PriceBreakdown`) using string unions instead of importing `@prisma/client` into client bundles.
- **`src/lib/pos/variant-rules.ts`** — Implements validation for all four rules (`OPTIONAL_SINGLE`, `REQUIRED_SINGLE`, `MULTIPLE`, `CUSTOM`), `toggleVariantOption()` (single-select replacement/deselect vs. multi-select respecting `maxSelect`), `getDefaultVariantSelection()` (pre-selects only `REQUIRED_SINGLE`'s first option), `formatVariantOptionLabel()` (omits `(+Rp 0)` on free options), `getRuleBadgeLabel()`, and deterministic `buildCartLineKey()` (merges identical item + sorted options + normalized note).
- **`src/lib/pos/pricing.ts`** — Implements whole-Rupiah `calculateLineUnitPrice()` and `calculateOrderBreakdown()` (clamps fixed-IDR discount to `0..subtotalIdr`, rounds `PERCENTAGE` charges after discount, applies `FIXED`, includes `OPEN` charges only when `> 0`, and returns all zeros when the cart is empty). Also formats short chip labels (`PB1 10%`, `+ Ongkir`) and summary row labels.
- **`src/lib/pos/category-tone.ts`** — Static Tailwind class map (`coffee`, `tea`, `bakery`, fallback) so category backgrounds and icon colors never use dynamic class interpolation.
- **`src/lib/pos/__tests__/variant-rules.test.ts` & `src/lib/pos/__tests__/pricing.test.ts`** — 18 `bun test` cases (57 assertions) covering every selection rule, free/paid labels, line-key merging, discount clamping, positive-only `OPEN` charges, empty carts, and the exact `2 × 35.000 + 1 × 32.000 → 117.300` baseline.
- **`package.json`** — Added `@types/bun` to `devDependencies` so `tsc --noEmit` resolves `bun:test` cleanly.

## 2. Database Loader & Persistent Cart Store

Wire live Prisma reads and a shared client cart state scoped to `/kasir/*` so the ticket survives refreshes and route transitions to M3's `/kasir/pembayaran`.

- **`src/lib/pos/queries.ts`** — `getPosCharges(storeId)` loads active charges ordered by `sortOrder`. `getPosRegisterData(storeId)` runs a single parallel `Promise.all` query fetching store info, categories, active menu items with nested variant groups/options, and active charges, then maps them to plain DTOs.
- **`src/components/pos/cart-provider.tsx`** — React Context + `useReducer` managing items, `orderType`, `customerName`, `orderNote`, `discountIdr`, `appliedChargeIds`, and `openChargeAmounts`. Persists to `sessionStorage` keyed by `paman-kasir-cart:${storeId}` after mount (avoiding SSR hydration mismatches), sanitizes stale charge IDs on restore, supports add/edit/merge via `upsertConfiguredLine`, clears `OPEN` charge amounts when toggled off, and memoizes `breakdown` using `calculateOrderBreakdown()`.
- **`src/app/(protected)/kasir/layout.tsx`** — Server Component calling `requireSession()` + `getPosCharges(session.storeId)` and wrapping `/kasir/*` children in `<CartProvider>`.

## 3. Minimal Shared UI Extension & Catalog Pane

Build the left/center browsing area (`02. Kasir`) with `44px+` touch targets throughout.

- **`src/components/ui/modal.tsx`** — Extended minimally with an optional `headerContent?: ReactNode` prop so `VariantPickerModal` can render a `48×48` thumbnail header next to the built-in close button without duplicating modal chrome.
- **`src/components/pos/category-icon.tsx`** — Static `switch`-based icon component (`coffee`, `leaf`, `croissant`, fallback `utensils`). Kept as a real component instead of returning a component from a helper to satisfy React 19's `react-hooks/static-components` ESLint rule.
- **`src/components/pos/catalog-header.tsx`** — Store title, `Kasir #01 • Menu Aktif`, and a hydration-safe neutral live clock badge (`Kasir Aktif • HH:mm WIB` with green dot) using `useSyncExternalStore` and a 30-second timer.
- **`src/components/pos/catalog-toolbar.tsx`** — Full-width `SearchInput` (`Cari menu aktif...`), scrollable category filter chips (`Semua` + store categories), and right-aligned `{filteredCount} menu aktif` counter.
- **`src/components/pos/product-card.tsx`** — Implements `Default` and `Selected` card states: category-tinted thumbnail (or image if set), `{category} • Varian` pill, circular qty badge when in cart, title, bold IDR price, and `44px` `+` / `−` buttons. Card tap area is a separate `<button>` sibling to the action buttons so there are no invalid nested buttons.
- **`src/components/pos/catalog-empty-state.tsx`** — Empty-catalog state linking to `/menu` and no-search-results state with `Reset Pencarian`.

## 4. Variant Picker Modal & Order Ticket

Build the customization dialog (`03. Kasir — Pilih Varian`) and the persistent right ticket panel.

- **`src/components/pos/variant-picker-modal.tsx`** — Supports both `"add"` and `"edit"` modes (re-keyed per open so initial state initializes cleanly without `useEffect` resets). Renders rule badges, `44px` option chips without `(+Rp 0)`, inline error messages on invalid submit, `Catatan Item (Opsional)` with `NotebookPen` icon, `<QtyStepper min={1} />`, and a live-priced primary CTA (`Tambah ke Pesanan` / `Perbarui Item`).
- **`src/components/pos/ticket-item-row.tsx`** — Left tap target opens edit mode; displays category thumbnail, name, variant/note/unit-price subtitle, bold teal line total, and `44px` inline `− qty +` stepper.
- **`src/components/pos/order-ticket-panel.tsx`** — Header with item-count pill and `Kosongkan pesanan` trash button, `Makan di Tempat / Bawa Pulang` toggle, compact customer/order-note inputs, scrollable item rows (or empty state), inline fixed-IDR `Diskon (Opsional)` editor clamped to subtotal, toggleable `Biaya Tambahan` chips (including inline `Rp` editor for `OPEN` charges like `Ongkir`), live totals card, and `Lanjut Bayar • Rp ... →` CTA.

## 5. Workspace Orchestration, Routes & Docs Sync

Connect the catalog, ticket, responsive drawer fallback, and modals, then wire the routes.

- **`src/components/pos/pos-register-workspace.tsx`** — Holds search, category, modal target, clear-cart confirm modal, and `<lg` drawer state. Uses a 3-column grid + fixed `400px` right ticket on `lg+` (`1024px+`), and a 2-column grid + floating bottom cart bar opening `OrderTicketPanel` inside M1's `SlideOverDrawer` below `1024px`. Shows a toast when decrementing from `qty === 1` removes a line; header trash button opens a confirmation modal before clearing the ticket.
- **`src/app/(protected)/kasir/page.tsx`** — Server Component calling `requireSession()` + `getPosRegisterData(session.storeId)` and passing serialized data to `<PosRegisterWorkspace />`.
- **`src/app/(protected)/kasir/pembayaran/page.tsx`** — Minimal M3 `RouteStub` with a `Kembali ke Kasir` link so `Lanjut Bayar` never hits a 404 and `sessionStorage` cart persistence can be verified now.
- **`docs/milestones/M2-core-pos-register.md`** — Updated with finalized decisions (neutral clock, fixed-IDR discount, positive-only `OPEN` charges, `REQUIRED_SINGLE`-only defaults, instant qty-1 removal + clear confirm modal, `<1024px` drawer fallback, `/kasir/pembayaran` stub, and actual seeded menu names).

## 6. Verification Loop

1. `bun test` — verify all 18 unit tests (57 assertions) pass in `variant-rules.test.ts` and `pricing.test.ts`.
2. `bunx prettier --write src/lib/pos src/components/pos src/components/ui/modal.tsx "src/app/(protected)/kasir" docs/milestones/M2-core-pos-register.md`
3. `bun run typecheck` (`tsc --noEmit`) — 0 errors after installing `@types/bun`.
4. `bun run lint` (`eslint`) — 0 errors, 0 warnings after switching icons to `<CategoryIcon />`.
5. `bun run build` — clean Next.js 16 production build (`16/16` routes + `ƒ Proxy (Middleware)`).
