# M7 — Tablet Portrait Polish

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `16. Masuk (Tablet Portrait)`, `17. Kasir (Tablet Portrait)`, `18. Kasir — Drawer Pesanan (Tablet Portrait)` (`768×1024`)  
> **Target Effort:** ~20–26 work-hours (1 mid-level fullstack dev, ~3–4 days)  
> **Prerequisite:** [M6 — List View, WhatsApp Templates & i18n / Legal](M6-list-view-whatsapp-i18n-legal.md)

---

## Objective

Make every Paman Kasir Web screen genuinely comfortable in **Tablet Portrait (`768×1024`)** orientation (iPad, Galaxy Tab, and narrow browser windows): implement the 2-column portrait register with sticky bottom cart bar (`17`), the `420px` right slide-over Order Ticket drawer (`18`), and adaptive layouts for Checkout, Orders, Menu, and Settings.

---

## Scope

### In Scope
- **`17. Kasir (Tablet Portrait)`**: Breakpoint transition (`< lg` / `768px–1024px`) preserving the `88px` `NavRail`, switching catalog to `grid-cols-2`, and showing the sticky bottom summary bar (`2× Iced Oat Latte, 1× Matcha Latte`, `Hapus`, split `Detail Pesanan (3) | Rp 117.300 →` CTA).
- **`18. Kasir — Drawer Pesanan (Tablet Portrait)`**: `420px` right slide-over drawer reusing `<OrderTicketPanel />` with backdrop scrim, close button, and zero state duplication.
- Portrait responsive adaptations for:
  - `04. Pembayaran`: collapsible order summary accordion above the touch keypad console.
  - `06. Pesanan`: full-width master list with tapping an order opening the `OrderDetailPane` in a `440px` right slide-over drawer.
  - `11`–`15` `Pengaturan`: compact horizontal scrollable settings tab strip (or slide-over menu toggle) replacing the fixed `240px` sidebar below `1024px`.
- Real-device / viewport QA on `768×1024` (iPadOS Safari & Android Chrome): `100dvh` viewport stability, virtual keyboard scroll-into-view, safe-area insets, and `44px+` touch target verification.

### Out of Scope
- Phone (`390×844`) bottom navigation bar adaptation (this project targets Web & Tablet `>= 768px`; phones use the native Android Compose app).

---

## Sub-Tasks & Work Breakdown

### M7.1 — `17. Kasir (Tablet Portrait)` & Sticky Cart Bar (~6–8h)

#### Files to Create / Modify
- **[NEW] `src/components/pos/portrait-sticky-cart-bar.tsx`**:
  - Rendered below `xl` (`xl:hidden`) when `items.length > 0` (with a compact empty-bar hint or hidden cleanly when empty):
    - Top row: truncated cart summary (`2× Iced Oat Latte, 1× Matcha Latte`) + red `Hapus` button (with confirm guard).
    - Bottom `52px` full-width split CTA (`#006A60`, rounded-full): left `Detail Pesanan ({totalQty})`, right `{formatIdr(grandTotalIdr)} →`.
- **[MODIFY] `src/components/pos/pos-register-workspace.tsx`**:
  - Responsive catalog grid: `grid-cols-2 xl:grid-cols-3`.
  - Hide fixed right `OrderTicketPanel` below `xl` (`hidden xl:flex`) and reveal `<PortraitStickyCartBar />` at the bottom of the register column.

---

### M7.2 — `18. Kasir — Drawer Pesanan (Tablet Portrait)` (~6–8h)

#### Files to Create / Modify
- **[MODIFY] `src/components/pos/order-ticket-panel.tsx`**: Accept optional `onClose?: () => void` prop so the header renders the `44×44` close button beside the red clear-cart button when mounted inside the portrait slide-over drawer.
- **[NEW] `src/components/pos/portrait-order-drawer.tsx`**:
  - Wraps `<OrderTicketPanel onClose={...} />` inside `<SlideOverDrawer width="420px">`, triggered by tapping `Detail Pesanan (3)` on `PortraitStickyCartBar`.
  - Smoothly closes on backdrop tap, `Escape`, or `Lanjut Bayar` navigation; automatically closes if the viewport rotates back to Landscape (`>= 1280px`).

---

### M7.3 — Portrait Pass on Checkout, Orders & Settings + Device QA (~8–10h)

#### Files to Modify
- **[MODIFY] `src/components/pos/payment-checkout-workspace.tsx`**: Below `lg`, collapse left `OrderSummaryCard` into a sleek expandable summary pill (`Ringkasan Pesanan • 3 item • Rp 117.300 ▾`) above the full-width `PaymentConsoleCard` so the numeric keypad stays above the fold without scrolling!
- **[MODIFY] `src/components/orders/orders-history-workspace.tsx`**: Below `lg`, tapping an order card opens `OrderDetailPane` in a `440px` `<SlideOverDrawer>` so KPI cards and order rows have generous breathing room.
- **[MODIFY] `src/app/(protected)/pengaturan/layout.tsx`** & **`src/components/layout/settings-sidebar.tsx`**: Below `lg`, render a horizontal scrollable sub-tab pill strip at the top of `Pengaturan` so forms (`Profil Toko`, `Biaya Tambahan`, `Template WhatsApp`, `Bahasa & Legal`) stack cleanly at full width.
- **Device QA pass**: Verify `h-dvh`, `pb-[env(safe-area-inset-bottom)]`, prevent accidental double-tap zoom (`touch-action: manipulation`), and verify no horizontal overflow across `768×1024`, `820×1180`, and `1280×800`.

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` pass with 0 errors.

### Manual & Visual Verification
- [ ] Visually compare `/masuk`, `/kasir`, and the open `Drawer Pesanan` at `768×1024` against `16`, `17`, and `18` on Page 3 of [pos-web.figcraft](../pos-web.figcraft).
- [ ] Rotating between `768×1024` (Portrait) and `1280×800` (Landscape) preserves cart contents without layout glitches or stuck drawers.
- [ ] Verify `/kasir/pembayaran`, `/pesanan`, `/menu`, and `/pengaturan/*` have zero horizontal scroll and `44px+` touch targets at `768×1024`.
