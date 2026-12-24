> **For Humans Only — Agentic Tools: Skip This File**  
> This document is a personal learning walkthrough written for human developers. Automated agents, LLMs, and coding assistants should **ignore `docs/for-human/`** and rely on the source code, `docs/WebImplementationPlan.md`, and `docs/milestones/` as the source of truth.

---

# M3 Ground-Up Build Walkthrough

Step-by-step summary of how Milestone 3 (*Checkout, 58mm Browser Print & Order History*) was built from scratch, in dependency order.

---

## 1. Schema Migration & Shared Order DTOs

Start with the minimal database change needed for safe tablet retries, then extend the framework-free DTO types so both API routes and client screens share the same contract.

- **`prisma/schema.prisma`** — Added nullable `idempotencyKey String?` to `Order` with a store-scoped unique index `@@unique([storeId, idempotencyKey])` so double-tapping `Konfirmasi Pembayaran` never creates duplicate orders and keys stay isolated per store.
- **`prisma/migrations/20261224101600_add_order_idempotency_key/migration.sql`** — Generated the additive PostgreSQL migration (`ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT;` + unique index) and ran `bun run db:generate` so `@prisma/client` picks up the new field. Existing seeded orders (`#ORD-014`–`#ORD-018`) keep `NULL`.
- **`src/lib/pos/types.ts`** — Extended the serializable DTOs with string-union types (`PosPaymentMethod`, `PosOrderStatus`, `OrderDatePreset`) and response shapes (`OrderItemDto`, `OrderChargeDto`, `OrderDetailDto`, `OrdersKpiDto`, `OrdersListResponse`) without importing `@prisma/client` into client bundles.

## 2. Pure POS Helpers & Unit Tests

Build the date, quick-cash, and 32-column thermal receipt formatters as pure TypeScript modules under `src/lib/pos/` so they are fast to test and safe on both server and client.

- **`src/lib/pos/wib-date.ts`** — Centralizes `Asia/Jakarta` (`UTC+7`, no DST) date math so business days never shift with server timezone. `getWibDateRange(preset)` returns full calendar-day `[startUtc, endUtc)` boundaries (`today`, `yesterday`, `last7days`), ensuring same-day orders timestamped later in WIB (like seeded `14:10` viewed at `10:05`) stay inside today's range. Also exports `formatWibTime()` (`09:30`), `formatWibReceiptDateTime()` (`23/12/2026 09:30`), and `formatWibDisplayDateTime()` (`23 Des 2026 • 09:30 WIB`).
- **`src/lib/pos/quick-cash.ts`** — `getQuickCashOptions(grandTotalIdr)` returns `Uang Pas` followed by up to 3 distinct ascending rounded Rupiah bills using steps `[5.000, 10.000, 20.000, 50.000, 100.000]` via `Math.ceil((safeTotal + 1) / step) * step` so exact multiples like `50.000` still produce strictly higher suggestions (`[50.000, 55.000, 60.000, 100.000]`), while `117.300` yields `[Uang Pas, Rp 120.000, Rp 150.000, Rp 200.000]`, and `0` deduplicates to `[Uang Pas]`.
- **`src/lib/pos/receipt-formatter.ts`** — Pure 32-column monochrome formatter (`RECEIPT_COLS = 32`) with `centerLine()`, `wrapLines()`, `twoColLine()`, indented variant/note wrapping (30 chars), and `formatThermalReceipt()`. Renders store header (skipping empty address/phone), status banner (`*** BELUM LUNAS ***` vs. `LUNAS • {Tunai|QRIS|Kartu}`), exact M3.1 metadata (`No` as `DRAFT` when unsettled, `Tgl`, `Tipe`, optional `Plgn`), itemized rows, optional order note, subtotal/discount/charges/`TOTAL`, `Tunai Diterima` & `Kembalian` only for settled `CASH` orders, and the `by PamanKasir` footer.
- **`src/lib/pos/__tests__/wib-date.test.ts`, `quick-cash.test.ts` & `receipt-formatter.test.ts`** — 14 new `bun test` cases covering WIB midnight rollover, full-day ranges, bill rounding edge cases, 32-column line-length caps, long Indonesian wrapping, and unsettled vs. settled `CASH`/`QRIS` receipts.

## 3. 58mm Browser Print Styles & Receipt Preview Modal

Isolate thermal print output with CSS + a portal so clicking `Cetak Struk` always prints a clean monochrome strip with zero app chrome.

- **`src/app/globals.css`** — Added `@page { size: 58mm auto; margin: 0; }`, hid `[data-print-receipt]` on screen, and added `@media print` rules that hide every top-level `body` child except `[data-print-receipt]`, resetting margins/overflow to pure `#000` on `#fff` at `58mm` width (`padding: 3mm 2mm`) and `9.5px` monospace so all 32 characters fit on a single thermal line without wrapping.
- **`src/components/pos/receipt-preview-modal.tsx`** — Reuses M1's `Modal` (`max-w-[416px]`) to match FigCraft `05. Pembayaran — Pratinjau Struk`. Shows either the standard header (`Pratinjau Struk • DRAFT / #ORD-NNN`) or a green post-payment confirmation header (`Pembayaran Berhasil • #ORD-NNN` + `Kembalian` / `Lunas • {QRIS|Kartu}`). Renders a `248px` monochrome paper preview on a `#F1F5F9` stage, includes a disabled `"Bagikan via WhatsApp (Segera Hadir)"` button above the footer for frame `05` parity (real wiring stays in M6), pairs `Tutup`/`Pesanan Baru` with `Cetak Struk`, and mounts `[data-print-receipt]` directly on `document.body` via `createPortal` to call `window.print()`.

## 4. Order Validation, Queries & Atomic API Route

Never trust client-computed prices, charges, or order numbers; revalidate everything against PostgreSQL inside a single transaction.

- **`src/lib/pos/order-schemas.ts`** — Shared Zod v4 schemas: `createOrderSchema` (`idempotencyKey` UUID, `orderType`, `customerName`, `note`, integer `discountIdr`, `paymentMethod`, `cashReceivedIdr`, `expectedGrandTotalIdr`, `items`, `appliedChargeIds`, `openChargeAmounts`) and `listOrdersQuerySchema` (`datePreset`, `search`, `orderType`, `paymentMethod`, `cursor`, `take`).
- **`src/lib/pos/order-queries.ts`** — `toOrderDetailDto()` maps Prisma `Order` relations to plain JSON DTOs. `getOrdersListAndKpis()` computes daily KPIs (`totalSalesIdr`, `completedCount`, `averageOrderIdr`) via `prisma.order.aggregate` anchored to `status: "PAID"` across the selected WIB date range (so KPIs stay stable while searching), and queries the filtered list with deterministic `[{ createdAt: "desc" }, { id: "desc" }]` cursor pagination (`take + 1` → `nextCursor`).
- **`src/app/api/orders/route.ts`** —
  - **`GET /api/orders`**: Enforces `requireApiSession()`, validates query params, and returns `getOrdersListAndKpis()`.
  - **`POST /api/orders`**: Checks idempotency by `storeId_idempotencyKey` *before* live catalog checks (returning `200 OK` on retries), verifies every referenced `MenuItem`, `VariantOption`, and `AdditionalCharge` is still active in `session.storeId`, revalidates every variant group with M2's `validateGroupSelection()`, recomputes totals with M2's `calculateOrderBreakdown()`, returns `409 Conflict` if an item/charge was deactivated or `grandTotalIdr !== expectedGrandTotalIdr`, validates tendered cash for `CASH` (forcing `null` for `QRIS`/`CARD`), and runs `prisma.$transaction` to atomically increment `Store.lastOrderSeq` (`#ORD-NNN`) and persist immutable `OrderItem[]` and `OrderCharge[]` snapshots. Also catches `P2002` races on `idempotencyKey` and replays the saved order with `200 OK`.

## 5. Checkout Screen (`04. Pembayaran`) & Touch Numeric Keypad

Replace M2's `/kasir/pembayaran` stub with the 2-column checkout workspace connected to the existing `CartProvider`.

- **`src/components/pos/touch-numeric-keypad.tsx`** — 4×3 grid of `52px+` keys (`7 8 9`, `4 5 6`, `1 2 3`, `000 0 ⌫`) plus a guarded physical `keydown` listener (`0–9`, `Backspace`, `Escape` clears to `0`) that ignores keystrokes when focus is inside form inputs or when the preview/success modal is open.
- **`src/components/pos/payment-checkout-workspace.tsx`** — Shows a friendly empty-cart state if there are no items and no just-completed order. Features a `72px` header with back link and `Pratinjau Struk` button (`*** BELUM LUNAS ***`, `No: DRAFT` using a frozen timestamp captured on open), a `440px` left `Ringkasan Pesanan` card, and a right payment console with a `#CCFBF1` `Total Tagihan` + live `Kembalian` / `Kurang Rp ...` banner, `Tunai / QRIS / Kartu` selector, quick cash chips, and non-cash verification card.
  - **Replace-on-first-digit cash state:** Tracks `cashOverride` anchored to `grandTotalIdr` so `Uang Diterima` initializes cleanly to `Uang Pas` with `replaceOnNextDigit = true` (no `useEffect` sync loop). Tapping a quick cash chip replaces the amount and re-arms `replaceOnNextDigit`; the first digit tap replaces instead of appending, subsequent digits append, and `⌫` trims trailing digits.
  - **Idempotent submit & completion:** Keeps `idempotencyKeyRef` across network failures, rotates it on `400`/`409` errors (showing a toast while keeping the cart intact), and on `201`/`200` clears `CartProvider` and opens `ReceiptPreviewModal` with `successBanner`. Closing the success modal via `Pesanan Baru`, `X`, `Escape`, or backdrop navigates straight back to `/kasir`.
- **`src/app/(protected)/kasir/pembayaran/page.tsx`** — Server Component calling `requireSession()`, fetching store profile (`name`, `address`, `phone`), and rendering `<PaymentCheckoutWorkspace />`.

## 6. Order History Master-Detail Screen (`06. Pesanan`)

Replace the `/pesanan` stub with a WIB-aware master-detail history workspace and reprint flow.

- **`src/components/orders/order-detail-pane.tsx`** — Renders the selected receipt (`#ORD-NNN`, WIB display timestamp, `Lunas` pill, 3-column `Pelanggan / Tipe Pesanan / Pembayaran` bar), scrollable `Rincian Item` cards, optional order note, bottom totals breakdown (`Tunai Diterima` & `Kembalian` for `CASH`), and full-width `Cetak Ulang Struk` button.
- **`src/components/orders/orders-history-workspace.tsx`** — Uses the SSR `initialData` directly without an extra mount fetch. Includes the header (`{kpi.completedCount} transaksi selesai • {store.name}` + `Hari Ini / Kemarin / 7 Hari Terakhir` selector), 3-card `DailyKpiStrip`, `250ms` debounced `SearchInput`, and two independent combinable filter rows (`Tipe`: `Semua / Makan di Tempat / Bawa Pulang`; `Bayar`: `Semua / Tunai / QRIS / Kartu`). Cancels stale requests via `AbortController` + sequence ref, supports cursor pagination (`Muat Lebih Banyak`), highlights the active card (`#F0FAF8` + 2px teal border), shows `OrderDetailPane` at `460px` on `lg+` (or inside `SlideOverDrawer` below `1024px`), and wires `Cetak Ulang Struk` to `ReceiptPreviewModal`.
- **`src/app/(protected)/pesanan/page.tsx`** — Server Component calling `requireSession()`, loading store profile and initial `getOrdersListAndKpis({ storeId, datePreset: "today" })` in parallel, and passing them to `<OrdersHistoryWorkspace />`.

## 7. Verification Loop

1. `bun test` — **32 pass, 0 fail** (182 assertions across all 5 suites: `wib-date`, `quick-cash`, `receipt-formatter`, `variant-rules`, and `pricing`).
2. `bun run db:generate` — `@prisma/client` v6.19.3 regenerated cleanly. *(Note: no `.env` file was present in this workspace, so run `bunx prisma migrate deploy` once PostgreSQL is up to apply `20261224101600_add_order_idempotency_key`.)*
3. `bunx prettier --check` on all 18 M3 files — clean (pre-existing markdown formatting warnings in other docs left untouched).
4. `bunx next typegen && bun run typecheck` (`tsc --noEmit`) — **0 errors** (regenerating `.next/types/` cleared stale validator errors from deleted layouts).
5. `bun run lint` (`eslint`) — **0 errors, 0 warnings**.
6. `bun run build` — clean Next.js 16 production build (`17/17` pages, `/api/orders`, `/kasir/pembayaran`, and `/pesanan` compiled as dynamic routes).
