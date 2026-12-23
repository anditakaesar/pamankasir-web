# M3 — Checkout, 58mm Browser Print & Order History

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `04. Pembayaran`, `05. Pembayaran — Pratinjau Struk`, `06. Pesanan` (`1280×800`)  
> **Target Effort:** ~32–40 work-hours (1 mid-level fullstack dev, ~1 week)  
> **Prerequisite:** [M2 — Core POS Register & Variant Selection](M2-core-pos-register.md)

---

## Objective

Complete the end-to-end cashier transaction loop: 2-column checkout with touch numeric keypad and live `Kembalian` (`04. Pembayaran`), tamper-proof atomic order creation (`POST /api/orders`), true 32-column **58mm Browser Print** receipt preview (`05. Pembayaran — Pratinjau Struk`), and master-detail Order History with WIB daily KPIs and `Cetak Ulang Struk` (`06. Pesanan`).

---

## Scope

### In Scope
- Pure, unit-tested 32-column 58mm monochrome thermal receipt formatter (`src/lib/pos/receipt-formatter.ts`) supporting both unsettled (`*** BELUM LUNAS ***`) and settled/reprint receipts.
- Dedicated `@media print` 58mm CSS stylesheet (`@page { size: 58mm auto; margin: 0; }`) and reusable `<ReceiptPreviewModal />` (`05. Pembayaran — Pratinjau Struk`).
- Smart Indonesian Rupiah quick-cash suggestion helper (`src/lib/pos/quick-cash.ts`).
- Atomic, idempotent `POST /api/orders` endpoint with server-side price/tax/discount recalculation and sequential `#ORD-NNN` numbering.
- **`04. Pembayaran`** at `/kasir/pembayaran`: left order summary, `Pratinjau Struk` (printer icon), `Total Tagihan` + live `Kembalian` banner, `Tunai / QRIS / Kartu`, quick cash chips, 4×3 touch numeric keypad (plus keyboard input), and post-payment receipt modal.
- **`06. Pesanan`** at `/pesanan`: WIB (`Asia/Jakarta`) daily KPI strip (`Total Penjualan`, `Transaksi Selesai`, `Rata-rata Order`), date/search/type/method filters, paginated order cards, right `460px` receipt breakdown pane, and `Cetak Ulang Struk`.

### Out of Scope (Deferred to Later Milestones)
- `Bagikan via WhatsApp` button wiring & WhatsApp template formatting (M6).
- Direct Web Bluetooth / WebUSB ESC/POS byte-stream printing (M8).
- Void / Refund order workflow (post-MVP).

---

## Sub-Tasks & Work Breakdown

### M3.1 — 32-Column 58mm Receipt Formatter & `@media print` Engine (~6–8h)

#### Files to Create / Modify
- **[NEW] `src/lib/pos/receipt-formatter.ts`**:
  - Pure 32-column text layout utilities:
    - `RECEIPT_COLS = 32`
    - `centerLine(text: string, width = 32): string`
    - `twoColLine(left: string, right: string, width = 32): string`
    - `wrapLines(text: string, width = 32): string[]`
    - `formatThermalReceipt(input: ReceiptFormatInput): ThermalReceiptBlock`
  - Produces exact 32-column monochrome output matching `05. Pembayaran — Pratinjau Struk`:
    - Header: uppercase store name (`KOPI & CO.`), wrapped address (`Jl. Senopati No. 45, Jakarta` / `Selatan`), phone (`+62 812-3456-7890`).
    - Status banner: `===` / `*** BELUM LUNAS ***` / `---` when `isSettled === false`; `===` / `LUNAS • {Tunai|QRIS|Kartu}` / `---` when `isSettled === true`.
    - Metadata: `No`, `Tgl` (`DD/MM/YYYY HH:mm` WIB), `Tipe` (`Makan di Tempat` / `Bawa Pulang`), optional `Plgn`.
    - Items: `{qty}x {itemName}` left + `{formatIdr(lineTotal)}` right; indented variant summary & item note lines wrapped cleanly to 30 chars.
    - Totals: `Subtotal ({n} item)`, optional `Diskon (-Rp ...)`, each applied charge, `===`, bold `TOTAL`, and (when `isSettled && paymentMethod === "CASH"`) `Tunai Diterima` & `Kembalian`.
    - Footer: `---`, `Terima kasih atas kunjungan Anda`, `by PamanKasir`.
- **[NEW] `src/lib/pos/__tests__/receipt-formatter.test.ts`**:
  - Unit tests asserting every formatted line is `<= 32` characters, long Indonesian names/addresses wrap cleanly, unsettled vs settled banners render properly, and exact IDR totals align.
- **[MODIFY] `src/app/globals.css`**:
  - Add dedicated `@page { size: 58mm auto; margin: 0; }` and `@media print` rules:
    - Hide main app layout (`[data-print-hide] { display: none !important; }`).
    - Render `[data-print-receipt]` at exact `58mm` width, `0` shadows/borders, monochrome `#000` ink on `#fff`, `var(--font-mono-receipt)` at `11px`, `white-space: pre`.
- **[NEW] `src/components/pos/receipt-preview-modal.tsx`**:
  - Matches `05. Pembayaran — Pratinjau Struk` (`max-w-[416px]` modal):
    - Header: `Pratinjau Struk • {orderNumber}`, subtitle `{BELUM LUNAS | LUNAS} • Thermal 58mm (32 kolom)`, `44×44` close button.
    - Stage (`#F1F5F9`) with narrow `248px` white monochrome paper (`font-mono`, `11px`, `#111827`).
    - Dedicated hidden-on-screen / visible-on-print portal node (`data-print-receipt`) so clicking **`Cetak Struk`** calls `window.print()` cleanly.
    - Footer: `Tutup` (`Button/Outlined`) + `Cetak Struk` (`Button/Primary`). *(Clean slot reserved above footer row for M6's `Bagikan via WhatsApp`.)*

---

### M3.2 — Quick Cash Helper & Atomic `POST /api/orders` (~6–8h)

#### Schema Note (Small Additive Field)
- Ensure `Order` includes `idempotencyKey String? @unique` (add in M1's schema or via a quick migration in M3.2) so double-tapping `Konfirmasi Pembayaran` on a tablet never creates duplicate orders!

#### Files to Create
- **[NEW] `src/lib/pos/quick-cash.ts`** + **`src/lib/pos/__tests__/quick-cash.test.ts`**:
  - `getQuickCashOptions(grandTotalIdr: number): QuickCashOption[]`:
    - First chip: `{ label: "Uang Pas", amount: grandTotalIdr, isExact: true }`.
    - Next 3 distinct rounded Rupiah bills above `grandTotalIdr` using Indonesian bill increments (`5.000`, `10.000`, `20.000`, `50.000`, `100.000`) — e.g., `117.300` → `[Uang Pas, Rp 120.000, Rp 150.000, Rp 200.000]`.
- **[NEW] `src/lib/pos/order-schemas.ts`**:
  - Shared `zod` schema `createOrderSchema`: `idempotencyKey` (UUID), `orderType`, `customerName?`, `note?`, `discountIdr` (`int().min(0)`), `paymentMethod`, `cashReceivedIdr?`, `items` (`min(1)` array of `{ menuItemId, selectedOptionIds, itemNote?, qty }`), `appliedChargeIds`, `openChargeAmounts`.
- **[NEW] `src/app/api/orders/route.ts`** (`POST` + `GET`):
  - **`POST /api/orders`**:
    1. `const session = await requireApiSession();`
    2. Validate body with `createOrderSchema`.
    3. Check existing `Order` by `idempotencyKey` (return `200` with existing receipt if already processed).
    4. Query authoritative `MenuItem`, `VariantOption`, and `AdditionalCharge` records scoped by `session.storeId`; verify every referenced item/option belongs to the store and satisfies `validateGroupSelection(...)`.
    5. Recompute `subtotalIdr`, `discountIdr`, each `OrderCharge`, and `grandTotalIdr` server-side using M2's `calculateOrderBreakdown(...)`.
    6. For `CASH`: validate `cashReceivedIdr >= grandTotalIdr` and compute `changeDueIdr`; for `QRIS`/`CARD`: set `cashReceivedIdr = null`, `changeDueIdr = null`.
    7. Run `prisma.$transaction`:
       - `const store = await tx.store.update({ where: { id: session.storeId }, data: { lastOrderSeq: { increment: 1 } } })`
       - `orderNumber = "#ORD-" + String(store.lastOrderSeq).padStart(3, "0")`
       - Create `Order` with nested immutable `OrderItem[]` and `OrderCharge[]`.
    8. Return `201 Created` with full `OrderDetailDto`.

---

### M3.3 — Checkout Screen (`04. Pembayaran`) & Touch Numeric Keypad (~10–12h)

#### Files to Create
- **[NEW] `src/app/(protected)/kasir/pembayaran/page.tsx`**: Loads store profile (`name`, `address`, `phone`) for receipt preview and renders `<PaymentCheckoutWorkspace />`.
- **[NEW] `src/components/pos/payment-checkout-workspace.tsx`**:
  - Reads active cart from `CartProvider` (if empty & no just-completed order, shows friendly empty state with button back to `/kasir`).
  - **Top Bar (`CheckoutTopBar`, `72px`)**:
    - `44×44` back button (`←` `/kasir`), `Pembayaran` heading, subtitle (`Pesanan Baru • {customer || "Pelanggan Umum"} • {orderTypeLabel}`).
    - Right: `Pratinjau Struk` outlined button with leading `Printer` icon → opens `<ReceiptPreviewModal isSettled={false} />`.
  - **Left Column (`440px` `OrderSummaryCard`)**:
    - `Ringkasan Pesanan` + `{totalQty} item` pill, customer & order-type strip, itemized cards (`2×` badge, name, variants, line total), optional order note strip, and bottom totals card (`Subtotal`, optional `Diskon`, PB1/Service/Ongkir, `Total Tagihan`).
  - **Right Column (`PaymentConsoleCard`)**:
    - **Total & Live Change Banner (`#CCFBF1`)**: Left-aligned `Total Tagihan` (`28px Bold`) + right-side `Kembalian` white pill (`#15803D` green when `cash >= total`, or `#BA1A1A` `Kurang Rp ...` when underpaid).
    - **Payment Method Selector (`52px`)**: `Tunai` (Banknote icon), `QRIS` (QrCode icon), `Kartu` (CreditCard icon).
    - **Cash Entry Console** (when `Tunai` selected):
      - `Uang Diterima` display box (`52px`, `#006A60` 2px focus border).
      - `QuickCashRow` chips from `getQuickCashOptions(grandTotalIdr)` (`44px`).
      - **`TouchNumericKeypad`** (`src/components/pos/touch-numeric-keypad.tsx`): 4×3 grid of `52px` keys (`7 8 9`, `4 5 6`, `1 2 3`, `000 0 ⌫`) + physical keyboard listener (`0–9`, `Backspace`, `Escape` clears).
    - **Non-Cash Confirmation Box** (when `QRIS` or `Kartu` selected): Displays exact amount due + concise verification hint (`Pastikan pembayaran QRIS / mesin EDC telah berhasil sebelum konfirmasi`).
    - **Confirm CTA (`52px`)**: `Konfirmasi Pembayaran • {formatIdr(grandTotalIdr)}` — sends `POST /api/orders` with generated `idempotencyKey`, shows loading spinner while in flight.
  - **Success Completion Modal**: On `201 Created`, clears `CartProvider` and immediately opens `<ReceiptPreviewModal isSettled={true} order={completedOrder} />` with a green confirmation header (`Pembayaran Berhasil • #ORD-019 • Kembalian Rp ...`), `Cetak Struk`, and `Pesanan Baru` button back to `/kasir`.

---

### M3.4 — Order History, WIB Daily KPIs & Master-Detail UI (`06. Pesanan`) (~10–12h)

#### Files to Create / Modify
- **[NEW] `src/lib/pos/wib-date.ts`** + **`src/lib/pos/__tests__/wib-date.test.ts`**:
  - `getWibDateRange(preset: "today" | "yesterday" | "last7days")`: Computes exact `[startUtc, endUtc)` boundaries in `Asia/Jakarta` (`UTC+7`) so midnight sales in Indonesia always land on the right business day regardless of server timezone!
  - `formatWibTime(date)` (`09:30`) and `formatWibDateTime(date)` (`23 Des 2026 • 09:30 WIB`).
- **[NEW] `src/lib/pos/order-queries.ts`**:
  - `getOrdersListAndKpis({ storeId, datePreset, search, orderType, paymentMethod, cursor, take = 20 })`:
    - `kpi`: Prisma `aggregate` on `status: "PAID"` in date range → `totalSalesIdr`, `completedCount`, `averageOrderIdr = completedCount > 0 ? Math.round(totalSalesIdr / completedCount) : 0`.
    - `orders`: filtered `Order.findMany` (`include: { items: true, charges: true }`, `orderBy: { createdAt: "desc" }`, cursor pagination `nextCursor`).
- **[MODIFY] `src/app/api/orders/route.ts`**: Add `GET /api/orders` exposing `getOrdersListAndKpis` for interactive client filtering and pagination.
- **[MODIFY] `src/app/(protected)/pesanan/page.tsx`**: Server Component calling `requireSession()` + initial `getOrdersListAndKpis({ storeId, datePreset: "today" })` + store info, passing initial data to `<OrdersHistoryWorkspace />`.
- **[NEW] `src/components/orders/orders-history-workspace.tsx`**:
  - Exact master-detail split matching `06. Pesanan` (`1280×800`):
  - **Left Master Pane**:
    - Header: `Pesanan`, subtitle `{completedCount} transaksi selesai • {store.name}`, date filter dropdown/pill (`Hari Ini`, `Kemarin`, `7 Hari Terakhir`).
    - **3-card `DailyKpiStrip`**: `Total Penjualan` (`#006A60` bold), `Transaksi Selesai`, `Rata-rata Order`.
    - `SearchInput` (`Cari no. pesanan atau nama pelanggan...`, debounced `250ms`) + filter chips (`Semua`, `Makan di Tempat`, `Bawa Pulang`, `Tunai`, `QRIS`, `Kartu`).
    - Scrollable order list cards (active card highlighted with `#F0FAF8` + `#006A60` 2px border, `Lunas • X item` badge) + `Muat Lebih Banyak` pagination + empty state.
  - **Right `460px` `OrderDetailPane`** (`src/components/orders/order-detail-pane.tsx`):
    - Order header (`#ORD-018`, WIB timestamp, `Lunas` pill, 3-col metadata bar: `Pelanggan`, `Tipe Pesanan`, `Pembayaran`).
    - Scrollable `Rincian Item` cards + optional order note strip.
    - Bottom receipt breakdown (`Subtotal`, optional `Diskon`, charges, `Total Dibayar`, plus `Tunai Diterima` & `Kembalian` for `CASH`) and full-width **`Cetak Ulang Struk`** CTA opening `<ReceiptPreviewModal isSettled={true} />`.

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun test` passes all tests in `receipt-formatter.test.ts`, `quick-cash.test.ts`, and `wib-date.test.ts` alongside M2's suites.
- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` all pass with 0 errors.

### Manual & Visual Verification
- [ ] On `/kasir/pembayaran`, tapping `Pratinjau Struk` opens the 58mm monochrome receipt modal with `*** BELUM LUNAS ***`, and triggering `Cetak Struk` shows a clean 58mm monochrome strip in Chrome's print preview (zero nav rail or modal buttons printed).
- [ ] On `Tunai`, tapping quick cash chips (`Uang Pas`, `Rp 120.000`, `Rp 150.000`, `Rp 200.000`) and keypad buttons (`0–9`, `000`, `⌫`) accurately updates `Uang Diterima` and `Kembalian`; underpaying disables `Konfirmasi Pembayaran`.
- [ ] Switching to `QRIS` or `Kartu` hides the cash keypad and allows exact-amount confirmation.
- [ ] Rapidly double-clicking `Konfirmasi Pembayaran` only creates **1** order in PostgreSQL (idempotency verified) with sequential `#ORD-NNN`, clears the cart, and opens the settled receipt modal.
- [ ] Navigating to `/pesanan` immediately reflects the new order at the top of the list and updates today's WIB KPIs (`Total Penjualan`, `Transaksi Selesai`, `Rata-rata Order`).
- [ ] Filtering by search, order type, and payment method works cleanly; clicking `Cetak Ulang Struk` prints the settled 58mm receipt matching the saved snapshot.
- [ ] Visually compare `/kasir/pembayaran`, the `Pratinjau Struk` modal, and `/pesanan` at `1280×800` against `04`, `05`, and `06` in [pos-web.figcraft](../pos-web.figcraft).
