# M6-4 — Full Screen-by-Screen ID/EN Translation Pass

> **Parent Milestone:** [M6-list-view-whatsapp-i18n-legal.md](M6-list-view-whatsapp-i18n-legal.md)  
> **Previous Chunk:** [M6-3-i18n-core-bahasa-legal.md](M6-3-i18n-core-bahasa-legal.md)

---

## Objective

Switch all authenticated UI screens, `/masuk` (via cookie fallback), thermal 58mm receipts, WhatsApp order summaries, and WIB display dates to react instantly to `Bahasa Indonesia` (`ID`) ↔ `English` (`EN`). Server API / Zod error messages remain in Indonesian for now.

---

## Scope

### Pure Formatter Localization (default `"ID"` for backwards compatibility)

- `src/lib/pos/wib-date.ts`: add `EN_SHORT_MONTHS` and optional `language: AppLanguage = "ID"` parameter on `formatWibDisplayDateTime`.
- `src/lib/pos/receipt-formatter.ts`: optional `language?: AppLanguage` on `getOrderTypeLabel`, `getPaymentMethodLabel`, and `ReceiptFormatInput` (`LUNAS`/`PAID`, `BELUM LUNAS`/`UNSETTLED`, `Tgl`/`Date`, `Tipe`/`Type`, `Plgn`/`Cust`, `Diskon`/`Discount`, `Tunai Diterima`/`Cash Received`, `Kembalian`/`Change`, `Catatan`/`Note`, footer thanks line).
- `src/lib/settings/test-print.ts`: optional `language?: AppLanguage` on `formatTestPrintReceipt`.
- `src/lib/pos/pricing.ts` & `src/lib/settings/schemas.ts`: optional `language` support on label helpers (`getChargeTypeLabel`, `formatChargeAdminSubtitle`, `formatChargeChipLabel`) as needed.

### Component Groups

- **Shell & Auth:** `nav-rail.tsx`, `bottom-nav.tsx`, `settings-sidebar.tsx`, `mobile-top-bar.tsx`, `src/app/(auth)/masuk/page.tsx`, `login-form.tsx`, `src/app/(protected)/error.tsx`, `src/app/(protected)/loading.tsx`.
- **UI Primitives (default aria-labels):** `modal.tsx`, `slide-over-drawer.tsx`, `search-input.tsx`.
- **POS & Checkout:** `catalog-header.tsx`, `catalog-toolbar.tsx`, `catalog-empty-state.tsx`, `product-card.tsx`, `product-list-row.tsx`, `ticket-item-row.tsx`, `order-ticket-panel.tsx`, `mobile-cart-sheet.tsx`, `pos-register-workspace.tsx`, `variant-picker-modal.tsx`, `touch-numeric-keypad.tsx`, `payment-checkout-workspace.tsx`, `receipt-preview-modal.tsx`.
- **Orders:** `orders-history-workspace.tsx`, `order-detail-pane.tsx`.
- **Menu & Backoffice:** `menu-page-header.tsx`, `menu-catalog-workspace.tsx`, `edit-menu-drawer.tsx`, `categories-workspace.tsx`, `edit-category-drawer.tsx`, `variants-workspace.tsx`, `edit-variant-drawer.tsx`.
- **Settings:** `settings-hub.tsx`, `store-profile-workspace.tsx`, `charges-workspace.tsx`, `edit-charge-drawer.tsx`, `printer-browser-workspace.tsx`, `whatsapp-template-workspace.tsx`, `language-legal-workspace.tsx`.

### Out of Scope

- Server-side API / Zod validation error message translation.

---

## Verification Checklist

- [ ] `bun test` passes extended `receipt-formatter.test.ts`, `wib-date.test.ts`, `whatsapp-formatter.test.ts`, and `messages.test.ts`.
- [ ] `bun run typecheck`, `bun run lint`, targeted `bunx prettier --check`, and `bun run build` pass with 0 errors.
- [ ] Switching `Bahasa Indonesia` ↔ `English` updates all screens, receipt previews, WhatsApp previews, and date labels immediately; logging out shows `/masuk` in the last selected language.
