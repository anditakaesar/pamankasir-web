# M2 — Core POS Register & Variant Selection

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `02. Kasir` (`1280×800`), `03. Kasir — Pilih Varian` (`1280×800`)  
> **Target Effort:** ~38–46 work-hours (1 mid-level fullstack dev, ~1 week)  
> **Prerequisite:** [M1 — Foundation, Prisma Schema, Auth & App Shell](M1-foundation-auth-shell.md)

---

## Objective

Build the interactive, touch-first POS register at `/kasir` backed by live Prisma catalog & charge data: fast 3-column product browsing with instant search/category filtering, full variant selection rule enforcement (`03. Kasir — Pilih Varian`), a persistent `400px` Order Ticket with `Diskon` and toggleable `Biaya Tambahan` (`PB1`, `Layanan`, open `Ongkir`), and a pure, unit-tested IDR pricing & cart engine shared with M3 Checkout.

---

## Scope

### In Scope
- Server-side catalog & active charges loader for `/kasir` (scoped by `session.storeId`).
- Pure domain engines (`src/lib/pos/variant-rules.ts` & `src/lib/pos/pricing.ts`) with full `bun test` unit test coverage.
- Shared `CartProvider` (`useReducer` + `sessionStorage` persistence per `storeId`) so active tickets survive navigation from `/kasir` → `/kasir/pembayaran` (M3) and accidental page refreshes.
- **`02. Kasir` Center Pane**: `Kopi & Co.` header with shift badge, instant search bar (`Cari menu aktif...`), category filter chips (`Semua`, `Kopi`, `Teh`, `Roti & Kue`), and 3-column `Card/Product` grid (`Default` & `Selected` states with qty badge + inline `−` / `+`).
- **`03. Kasir — Pilih Varian` Modal**: Add and edit modes, required/optional/multiple/custom selection rule validation, free options omitting `(+Rp 0)`, leading note icon on `Catatan Item (Opsional)`, `48px` qty stepper, and live-priced primary CTA.
- **`02. Kasir` Persistent `400px` Right Order Ticket**: `Makan di Tempat / Bawa Pulang`, compact customer & note inputs, scrollable `Row/TicketItem` list (tap to re-edit variant/note), compact `Diskon (Opsional)` editor, `Biaya Tambahan` toggle chips (including open-amount `Ongkir` popover), live Subtotal/Charges/Total summary, empty-cart state, and `Lanjut Bayar • Rp ... →` CTA.

### Out of Scope (Deferred to Later Milestones)
- Payment screen (`/kasir/pembayaran`), touch keypad, and atomic order persistence (M3).
- 58mm thermal receipt preview & print CSS (M3).
- Register List View (`02b. Kasir — Tampilan Daftar`) and WhatsApp quick-share button (M6).
- Portrait Tablet sticky cart bar & `420px` slide-over Order Ticket drawer (`17`, `18`) (M7).

---

## Sub-Tasks & Work Breakdown

### M2.1 — Pure POS Domain Engines & Unit Tests (~8–10h)

Keep all pricing and variant validation logic framework-free so both client components (instant UI feedback) and M3's server-side checkout endpoint (`POST /api/orders`) execute the exact same math.

#### Files to Create
- **[NEW] `src/lib/pos/types.ts`**:
  - DTOs for `PosMenuItem`, `PosCategory`, `PosVariantGroup`, `PosVariantOption`, `PosCharge`, `CartLine`, `CartState`, and `PriceBreakdown`.
- **[NEW] `src/lib/pos/variant-rules.ts`**:
  - `validateGroupSelection(group, selectedOptionIds)`:
    - `OPTIONAL_SINGLE`: valid when `0 <= count <= 1`
    - `REQUIRED_SINGLE`: valid when `count === 1`
    - `MULTIPLE`: valid when `count >= 0`
    - `CUSTOM`: valid when `group.minSelect <= count` and `(group.maxSelect === null || count <= group.maxSelect)`
  - `toggleVariantOption(group, currentIds, optionId)`: handles single-select replacement/deselect vs multi-select toggle respecting `maxSelect`.
  - `getDefaultVariantSelection(groups)`: pre-selects the first option for `REQUIRED_SINGLE` groups so fast cashiers can tap-add with minimal friction.
  - `formatVariantOptionLabel(option)`: returns `option.name` when `priceDeltaIdr === 0` (omitting `(+Rp 0)` per v1.6.0), otherwise `${option.name} (+${formatIdr(option.priceDeltaIdr)})`.
  - `buildCartLineKey(menuItemId, selectedOptionIds, itemNote)`: deterministic key merging identical item + variant + note combinations while separating distinct customizations.
- **[NEW] `src/lib/pos/pricing.ts`**:
  - `calculateLineUnitPrice(basePriceIdr, selectedOptions)`: integer sum of base price + option deltas.
  - `calculateOrderBreakdown({ items, discountIdr, charges, appliedChargeIds, openChargeAmounts })`:
    - `subtotalIdr = sum(item.unitPriceIdr * item.qty)`
    - `clampedDiscountIdr = Math.min(Math.max(0, discountIdr), subtotalIdr)`
    - `taxableBaseIdr = subtotalIdr - clampedDiscountIdr`
    - For each active charge in `appliedChargeIds`:
      - `PERCENTAGE`: `Math.round((taxableBaseIdr * charge.value) / 100)`
      - `FIXED`: `charge.value`
      - `OPEN`: `Math.max(0, openChargeAmounts[charge.id] ?? 0)`
    - `grandTotalIdr = taxableBaseIdr + sum(appliedCharges.amountIdr)`
    - Verify baseline sample: `2× 35.000 + 1× 32.000 = 102.000` subtotal, `PB1 10% = 10.200`, `Layanan 5% = 5.100`, `grandTotalIdr = 117.300`.
- **[NEW] `src/lib/pos/__tests__/variant-rules.test.ts`** & **`src/lib/pos/__tests__/pricing.test.ts`**:
  - Run via `bun test`; test all 4 selection rules, free vs paid label formatting, cart key merging, discount clamping, percentage rounding, fixed & open charges (`Ongkir`), and empty cart (`grandTotalIdr === 0`).

---

### M2.2 — Catalog Data Loader & Persistent Cart Store (~6–8h)

#### Files to Create / Modify
- **[NEW] `src/lib/pos/queries.ts`**:
  - `getPosRegisterData(storeId: string)`: Single parallel Prisma query loading:
    - Active `Store` header info (`name`, `address`, `phone`)
    - Ordered `Category[]` (`orderBy: { sortOrder: "asc" }`)
    - Active `MenuItem[]` (`where: { storeId, isActive: true }`) including attached `VariantGroup` + `VariantOption[]` ordered by `sortOrder`
    - Active `AdditionalCharge[]` (`where: { storeId, isActive: true }`, `orderBy: { sortOrder: "asc" }`)
- **[NEW] `src/components/pos/cart-provider.tsx`**:
  - React Context + `useReducer` managing `CartState`:
    - `items: CartLine[]`, `orderType: "DINE_IN" | "TAKEAWAY"`, `customerName: string`, `orderNote: string`, `discountIdr: number`, `appliedChargeIds: string[]` (seeded from `charges.filter(c => c.autoApply)`), `openChargeAmounts: Record<string, number>`.
  - Actions: `ADD_OR_INCREMENT_SIMPLE_ITEM`, `UPSERT_CONFIGURED_LINE` (supports both adding new variant line and editing an existing cart line), `INCREMENT_LINE`, `DECREMENT_LINE`, `DECREMENT_LATEST_BY_MENU_ITEM`, `SET_ORDER_TYPE`, `SET_CUSTOMER_NAME`, `SET_ORDER_NOTE`, `SET_DISCOUNT`, `TOGGLE_CHARGE`, `SET_OPEN_CHARGE_AMOUNT`, `CLEAR_CART`.
  - Persists to `sessionStorage` keyed by `paman-kasir-cart:${storeId}` (hydrated safely after mount to avoid SSR hydration mismatches), wrapped around `/(protected)/kasir/*` via `src/app/(protected)/kasir/layout.tsx` so `/kasir` and M3's `/kasir/pembayaran` share the exact live cart!

---

### M2.3 — Register Catalog Pane (`02. Kasir` Left/Center) (~10–12h)

#### Files to Create / Modify
- **[NEW] `src/app/(protected)/kasir/layout.tsx`**: Fetches `storeId` + active charges, wraps children in `<CartProvider>`.
- **[MODIFY] `src/app/(protected)/kasir/page.tsx`**: Server Component calling `requireSession()` + `getPosRegisterData(storeId)`, passing serialized DTOs to `<PosRegisterWorkspace />`.
- **[NEW] `src/components/pos/pos-register-workspace.tsx`**:
  - Split-pane layout matching `02. Kasir` (`1280×800`): scrollable center `CatalogPane` (`flex-1 bg-canvas`) + fixed `w-[400px]` right `OrderTicketPanel`.
- **[NEW] `src/components/pos/catalog-header.tsx`**:
  - Store title (`Kopi & Co.`), `Kasir #01 • Menu Aktif`, and live shift/clock pill (`Shift Pagi • HH:mm WIB` with green dot).
- **[NEW] `src/components/pos/catalog-toolbar.tsx`**:
  - Full-width `SearchInput` (`Cari menu aktif...`) + category filter chips (`Semua`, plus dynamic store categories) + right-aligned `{filteredCount} menu aktif` counter.
- **[NEW] `src/components/pos/product-card.tsx`**:
  - Exact visual parity with Page 1 `Card/Product` (`State=Default` & `State=Selected`):
    - Category-tinted thumbnail (`#EFEBE9` Kopi, `#DCFCE7` Teh, `#FEF3C7` Roti & Kue) or uploaded WebP image if present, top-left category pill (`Kopi • Varian` when variants attached, else `Kopi`), top-right circular `#006A60` total qty badge when in cart.
    - Item name (`15px SemiBold`), formatted IDR price (`#006A60 Bold`), and `+` button (`Default`) or inline `−` / `+` buttons (`Selected`).
    - **Tap behavior**:
      - No variants attached: card tap or `+` increments immediately; `−` decrements.
      - Variants attached: card tap or `+` opens `VariantPickerModal` (`mode="add"`); `−` decrements the latest cart line for that item.
- **[NEW] `src/components/pos/catalog-empty-state.tsx`**: Clear empty states for "no search matches" (`Reset Pencarian`) and "no active menu items yet" (link to `/menu`).

---

### M2.4 — Variant Selection Modal (`03. Kasir — Pilih Varian`) (~8–10h)

#### Files to Create
- **[NEW] `src/components/pos/variant-picker-modal.tsx`**:
  - Built on M1's `<Modal>` (`max-w-[560px]`):
    - **Header**: `48×48` category thumbnail, item title (`Iced Oat Latte`), `Harga dasar: Rp 35.000`, `44×44` close button.
    - **Variant Groups List**:
      - Group heading + rule pill (`Wajib • Pilih 1` in `#CCFBF1`, `Opsional • Pilih 1` / `Pilih Banyak` in `#F1F5F9`).
      - Touch-friendly `44px` selectable `<Chip>` options rendered via `formatVariantOptionLabel` (no `(+Rp 0)` on free options).
      - Inline validation hint if a required/custom group constraint isn't met.
    - **Item Note**: Label `Catatan Item (Opsional)` + `44px` input with leading `NotebookPen` icon (`Mis. es sedikit, ekstra panas...`).
    - **Sticky Footer**: `48px` `<QtyStepper>` + full-width primary CTA:
      - Add mode: `Tambah ke Pesanan • {formatIdr(lineTotalIdr)}`
      - Edit mode (when opened by tapping a `Row/TicketItem` in the ticket): `Perbarui Item • {formatIdr(lineTotalIdr)}`

---

### M2.5 — Persistent `400px` Right Order Ticket (`02. Kasir` Right Pane) (~8–10h)

#### Files to Create
- **[NEW] `src/components/pos/order-ticket-panel.tsx`**:
  - Matches `02. Kasir`'s `400px` right panel (`bg-surface border-l border-border-subtle flex flex-col h-full`):
  - **Top Section (`TicketTop`)**:
    - Header: `Pesanan`, `{totalQty} item` pill (`#CCFBF1`), and `44×44` red clear-cart trash button (opens quick confirmation if `items.length > 0`).
    - Equal-width `44px` order type toggle (`✓ Makan di Tempat` / `Bawa Pulang`).
    - Compact `40px` icon-prefixed inputs: `Nama pelanggan (opsional)` (`User` icon) and `Catatan pesanan (opsional)` (`NotebookPen` icon).
  - **Middle Scrollable Section (`TicketItemsArea`)**:
    - Header: `Daftar Pesanan ({totalQty})` + `Ketuk item untuk ubah varian`.
    - Clean empty-cart placeholder (`Belum ada menu dipilih — ketuk produk di sebelah kiri untuk mulai pesanan`).
    - `Row/TicketItem` cards (`src/components/pos/ticket-item-row.tsx`): category-tinted thumbnail, title, variant/note + unit price subtitle, bold teal line total, inline `− qty +` stepper, and tap-to-edit reopening `VariantPickerModal` pre-populated with that line's selections.
  - **Bottom Sticky Footer (`TicketFooter`)**:
    - **Compact `Diskon (Opsional)` row**: displays `Rp 0` (or formatted discount) with `Tag` icon; tapping toggles an inline numeric IDR input (`Rp`) with clear button and automatic clamping to `subtotalIdr`.
    - **`Biaya Tambahan` toggle chip row**: renders all active store charges (`✓ PB1 10%`, `✓ Layanan 5%`, `+ Ongkir`, etc.):
      - Tapping a `PERCENTAGE` or `FIXED` chip toggles it on/off immediately.
      - Tapping an `OPEN` charge chip (e.g., `+ Ongkir`) opens a compact inline/popover IDR input (`Rp`) so the cashier enters the custom amount and confirms.
    - **Totals Summary Card (`#F6F8F8`)**: `Subtotal ({totalQty} item)`, optional `Diskon` (`-Rp ...`), each applied charge row (`Pajak PB1 (10%)`, `Biaya Layanan (5%)`, etc.), divider, and bold **`Total Tagihan`**.
    - **CTA Row**: Full-width `48px` primary button `Lanjut Bayar • {formatIdr(grandTotalIdr)} →` (navigates to `/kasir/pembayaran`; disabled when cart is empty).

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun test` passes all unit tests in `variant-rules.test.ts` and `pricing.test.ts` (including exact `Rp 102.000` → `Rp 117.300` PB1/Service math, discount clamping, and open `Ongkir` calculation).
- [ ] `bun run typecheck` (`tsc --noEmit`) passes with 0 errors.
- [ ] `bun run lint` and `bun run format:check` pass cleanly.
- [ ] `bun run build` succeeds with zero warnings/errors.

### Manual & Visual Verification
- [ ] Searching (`"oat"`, `"croissant"`) and switching category chips (`Semua`, `Kopi`, `Teh`, `Roti & Kue`) filters instantaneously with accurate `X menu aktif` counts.
- [ ] Adding a simple item (`Butter Croissant`) increments immediately and transitions the card to `Selected` (teal border, qty badge, inline `−` / `+`).
- [ ] Adding a variant item (`Iced Oat Latte`) opens `03. Kasir — Pilih Varian`; free options (`Regular`, `Susu Full Cream`) display without `(+Rp 0)`; selecting `Susu Oat (+Rp 5.000)` updates the CTA live to `Rp 40.000`; adding two different variant combinations creates two distinct rows in the ticket while showing combined qty badge on the catalog card.
- [ ] Tapping an existing ticket item reopens `VariantPickerModal` in edit mode and updates the line cleanly.
- [ ] Entering `Diskon`, toggling `PB1 10%` / `Layanan 5%`, and setting an open `Ongkir` amount immediately recalculate `Total Tagihan` and persist across a browser reload (`sessionStorage`).
- [ ] Visually compare `/kasir` and the Variant Modal at `1280×800` against `02. Kasir` and `03. Kasir — Pilih Varian` in [pos-web.figcraft](../pos-web.figcraft) — zero clipped buttons, zero overlap, `44px+` touch targets throughout.
