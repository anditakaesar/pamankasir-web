# M5b-2 — Mobile Web Kasir (`M02`–`M05`)

> **Parent Milestone:** [M5b-mobile-web.md](M5b-mobile-web.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page `4. Mobile Web (390×844)`, frames `M02`, `M03`, `M04`, `M05`  
> **Target Effort:** ~10–12h (maps original `M5b.3`)  
> **Prerequisite:** [M5b-1](M5b-1-foundation-shell.md)

---

## Objective

Deliver the complete mobile POS register experience (`< md`): compact 2-column product cards, an in-flow mobile cart bar (hidden when empty on `< md` only), a 2-step cart flow (`MobileCartSheet` `M04` → full-screen `Detail Pesanan` `M05`), and bottom-sheet variant picking (`M03`).

---

## Scope & Key Decisions

- **Empty cart bar visibility:** Hidden when cart is empty on **mobile only (`< md`)**. Tablet portrait (`md–lg`) keeps the existing always-visible cart bar unchanged.
- **2-step cart overlays:** State-driven overlays inside `PosRegisterWorkspace` (not routes); cart stays in `CartProvider` (`sessionStorage`). No `history.pushState` hook in M5b.
- **iOS zoom prevention:** Update the 4 raw `<input>` elements inside `order-ticket-panel.tsx` (customer name, order note, discount, open charge) to `text-base md:text-sm`.
- **Out of scope:** `M02b` Grid/List view toggle (M6) and WhatsApp button on `M05` (M6).

---

## Files to Create / Modify

- **[MODIFY] `src/components/pos/catalog-header.tsx`** (`M02`)
  - Add `totalQty: number` prop.
  - Mobile: `text-xl md:text-2xl` title, `Kasir #01 • Menu Aktif` subtitle, right `{totalQty} Item` pill (`bg-primary-container text-on-primary-container md:hidden`).
  - Existing WIB clock pill: `hidden md:inline-flex`.
- **[MODIFY] `src/components/pos/catalog-toolbar.tsx`**
  - Chip row: `flex-nowrap overflow-x-auto scrollbar-none -mx-4 px-4 md:mx-0 md:px-0`.
  - Hide `{n} menu aktif` on mobile (`hidden md:inline`). No grid/list toggle.
- **[MODIFY] `src/components/pos/product-card.tsx`** (`Card/Product-Mobile`)
  - Mobile `p-2.5 md:p-3`, `aspect-[4/3] md:aspect-auto md:h-24` image area with overlaid `Kopi • Varian` badge (top-left) and qty badge (top-right).
  - Title `text-sm md:text-[15px]`.
  - Compact `−`/`+` on mobile: keep `size-11` (`44px`) hit area wrapping a visual `size-8 md:size-11` pill so touch targets remain accessible on `360px` screens.
  - Selected state: `border-2 border-primary`.
- **[MODIFY] `src/components/pos/ticket-item-row.tsx`**
  - Crisp mobile card style (`rounded-2xl border p-3 md:p-2.5`), `text-xs` variant summary, teal price, comfortable stepper hit area.
- **[NEW] `src/components/pos/mobile-cart-sheet.tsx`** (`M04`)
  - Bottom sheet via `Modal mobileSheet` (`md:hidden`).
  - Header: `Keranjang Saat Ini` / `{totalQty} item • Subtotal Rp …`, red `Hapus` button (opens clear confirm modal), `X`.
  - Body: `TicketItemRow` cards (tap row to edit variants via `VariantPickerModal`, inline `−`/`+` stepper).
  - Footer: split CTA button `Detail Pesanan ({totalQty}) | Rp … →` which closes `M04` and opens full-screen `M05`.
- **[MODIFY] `src/components/pos/order-ticket-panel.tsx`** (`M05`)
  - Add props: `layout?: "panel" | "mobile-screen"` (default `"panel"`) and `onAddMore?: () => void`.
  - Update all 4 raw `<input>` elements (customer name, note, discount, open charge) to `text-base md:text-sm`.
  - `mobile-screen` layout (inside full-screen `SlideOverDrawer`, title `Detail Pesanan`, trash in `headerActions`):
    - Order-type segmented control → stacked `Nama Pelanggan` row → `Diskon (Opsional)` row → `Catatan Pesanan` row → wrapping `Biaya Tambahan` chips → `Item Pesanan ({totalQty})` + `+ Tambah lagi` (`onAddMore`) → totals card → sticky **`Bayar • Rp …`** link to `/kasir/pembayaran`.
  - `panel` layout stays unchanged for tablet landscape/desktop.
- **[MODIFY] `src/components/pos/variant-picker-modal.tsx`** (`M03`)
  - Use `Modal mobileSheet`.
  - Header thumbnail + name + `Harga dasar Rp …` + `X`; wrapping option pills; footer qty pill stepper + full-width `Tambah • Rp …` (or `Simpan • Rp …` in edit mode).
- **[MODIFY] `src/components/pos/pos-register-workspace.tsx`**
  - Pass `totalQty` to `CatalogHeader`.
  - Padding `px-4 pt-4 md:px-5 md:pt-5`; grid `grid-cols-2 gap-3 md:gap-3.5 lg:grid-cols-3`.
  - Convert the bottom cart bar below `lg` to an **in-flow `shrink-0` footer** of the catalog column (removes `fixed … pl-[104px]` and excess `pb-24` padding).
  - When `totalQty === 0`, apply `hidden md:block` so it is hidden on mobile only and remains visible on tablet portrait (`md–lg`).
  - Mobile cart bar includes a 1-line truncated item summary (`2× Iced Oat Latte, 1× Matcha Latte`) + red `Hapus` button.
  - `useIsMobile()` behavior split:
    - Mobile: cart bar opens `MobileCartSheet` (`M04`) → `Detail Pesanan` opens full-screen `SlideOverDrawer` (`M05`).
    - Tablet (`md–lg`): cart bar opens existing `SlideOverDrawer` with `OrderTicketPanel` (`layout="panel"`).
  - Clear-cart `Modal` uses `mobileSheet`.

---

## Verification Checklist

- [ ] `bun test && bun run typecheck && bun run lint && bun run format:check && bun run build` pass with 0 errors.
- [ ] At `390×844` and `360×800`: empty cart hides cart bar; no horizontal scroll; all card buttons have `≥ 44px` hit areas.
- [ ] Full mobile add flow: tap variant item → `M03` sheet → cart bar appears with summary & `Hapus` → `M04` cart sheet → tap item to re-edit variant → `Detail Pesanan` (`M05` fullscreen) → `+ Tambah lagi` closes back to catalog → `Bayar` navigates to `/kasir/pembayaran`.
- [ ] Focusing customer name / note / discount / open-charge inputs on iOS does not trigger page zoom.
- [ ] Regression at `768×1024`: cart bar remains visible even when empty and opens the right `SlideOverDrawer`.
- [ ] Regression at `1280×800`: `400px` right `OrderTicketPanel` and 3-column grid are unchanged.
