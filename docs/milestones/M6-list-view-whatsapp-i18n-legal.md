# M6 — List View, WhatsApp Templates & i18n / Legal

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `02b. Kasir — Tampilan Daftar`, `14. Pengaturan — Template WhatsApp`, `15. Pengaturan — Bahasa & Legal` (`1280×800`)  
> **Target Effort:** ~28–38 work-hours (1 mid-level fullstack dev, ~1 week)  
> **Prerequisite:** Phase 1 MVP ([M1](M1-foundation-auth-shell.md)–[M5](M5-settings-qa-deploy.md))

---

## Objective

Bring Paman Kasir Web to full **v1.6.0 functional parity** (excluding direct Bluetooth/USB hardware): add the compact horizontal Register List View (`02b`), Web-native WhatsApp order sharing & template configuration (`14`), and full Bahasa Indonesia / English switching with bundled `EULA` and `GNU AGPLv3` legal documents (`15`).

---

## Scope

### In Scope
- **`02b. Kasir — Tampilan Daftar`**: Grid/List view toggle button next to search on `/kasir` (persisted in `localStorage`), compact `72px` horizontal product list rows with category icons, variant hint, and inline qty steppers.
- **`14. Pengaturan — Template WhatsApp`** (`/pengaturan/whatsapp`): `Saluran Berbagi Web` (`WhatsApp Web (wa.me)` / `Salin ke Clipboard`), `Template Pesan Tambahan` editor, live WhatsApp chat-bubble preview, and `PATCH /api/store/whatsapp`.
- **WhatsApp Share Buttons**: Wire the `48×48` green WhatsApp icon button on `02. Kasir` / `02b` and the full-width `Bagikan via WhatsApp` button on `05. Pembayaran — Pratinjau Struk` & `06. Pesanan`.
- **`15. Pengaturan — Bahasa & Legal`** (`/pengaturan/bahasa-legal`): `Bahasa Aplikasi` selector (`Bahasa Indonesia` / `English`), `Tentang Aplikasi` (`v1.6.0`), full typed ID/EN dictionary across all screens, and tabbed `EULA | Lisensi (GNU AGPLv3)` document reader.

### Out of Scope
- Android-only app chooser dialog (`WhatsApp` vs `WhatsApp Business`).
- Portrait Tablet sticky cart bar & Order Ticket drawer (M7).
- Web Bluetooth / WebUSB ESC/POS printing (M8).

---

## Sub-Tasks & Work Breakdown

### M6.1 — `02b. Kasir — Tampilan Daftar` (Grid / List Toggle) (~6–8h)

#### Files to Create / Modify
- **[MODIFY] `src/components/pos/catalog-toolbar.tsx`**: Add the `46×46` segmented `Grid | List` toggle button beside `SearchInput` (persisted via `localStorage` key `paman-kasir-view-mode`).
- **[NEW] `src/components/pos/product-list-row.tsx`**:
  - Matches `02b. Kasir — Tampilan Daftar` (`72px` height): `48×48` category-tinted thumbnail/image, product name (`15px SemiBold`), bold teal price + `• {Kategori} • Opsi Varian` subtitle, active `#F0FAF8` + `#006A60` 2px border when in cart, inline `44px` `− qty +` stepper (selected) or `44×44` `+` button (default).
- **[MODIFY] `src/components/pos/pos-register-workspace.tsx`**: Render `ProductCard` grid or `ProductListRow` vertical list based on active view mode, sharing identical click/variant handlers.

---

### M6.2 — `14. Pengaturan — Template WhatsApp` & Share Integration (~10–12h)

#### Files to Create / Modify
- **[NEW] `src/lib/pos/whatsapp-formatter.ts`** + **`src/lib/pos/__tests__/whatsapp-formatter.test.ts`**:
  - `formatOrderForWhatsApp({ storeName, orderNumber?, orderType, customerName?, items, subtotalIdr, discountIdr, charges, grandTotalIdr, template })`:
    - Generates clean WhatsApp-markdown summary (`*Kopi & Co.* — Pesanan #ORD-018`, bullet items, PB1/Service, `*Total: Rp 117.300*`, separated by blank line + appended `whatsappTemplate`).
  - `shareViaWhatsApp({ text, channel })`:
    - If `WA_WEB`: opens `https://wa.me/?text=${encodeURIComponent(text)}` in a new tab (`noopener,noreferrer`).
    - If `CLIPBOARD` (or popup blocked): writes to `navigator.clipboard.writeText(text)` and returns `"copied"` for toast confirmation (`Pesan pesanan disalin ke clipboard`).
- **[NEW] `src/app/api/store/whatsapp/route.ts`** (`PATCH`): Saves `whatsappChannel` and `whatsappTemplate` (`max 1000` chars) scoped to `session.storeId`.
- **[MODIFY] `src/app/(protected)/pengaturan/whatsapp/page.tsx`** + **`src/components/settings/whatsapp-template-workspace.tsx`**:
  - Matches `14. Pengaturan — Template WhatsApp`: 2-column layout with channel selector cards, multi-line template editor, info tip, `Batal` / `Simpan Pengaturan`, and live green WhatsApp bubble preview (`PRATINJAU PESAN WHATSAPP`).
- **[MODIFY] `src/components/pos/order-ticket-panel.tsx`** & **`src/components/pos/receipt-preview-modal.tsx`**:
  - Activate the `48×48` green WhatsApp icon button beside `Lanjut Bayar` on `02. Kasir` / `02b` and the full-width `Bagikan via WhatsApp` button above `Tutup` + `Cetak Struk` on `05. Pratinjau Struk`.

---

### M6.3 — `15. Pengaturan — Bahasa & Legal` & Full ID/EN i18n (~12–18h)

#### Files to Create / Modify
- **[NEW] `src/lib/i18n/messages-id.ts`**, **`src/lib/i18n/messages-en.ts`**, & **`src/lib/i18n/i18n-provider.tsx`**:
  - Strictly typed key dictionary (`type TranslationKey = keyof typeof messagesId`) covering navigation, auth, register, variants, payment, receipts, orders, menu CRUD, and settings.
  - Hydrated from `Store.language` (default `ID`) with instant client switching + `PATCH /api/store/language` persistence.
- **[NEW] `src/lib/legal/eula.ts`** & **`src/lib/legal/agplv3.ts`**: Bundled EULA (`Copyright (c) 2026 Andita Fahmi`, Free Software, Disclaimer of Warranty, Limitation of Liability) and official GNU AGPLv3 license text.
- **[NEW] `src/app/api/store/language/route.ts`** (`PATCH`): Persists `Store.language` (`ID` | `EN`).
- **[MODIFY] `src/app/(protected)/pengaturan/bahasa-legal/page.tsx`** + **`src/components/settings/language-legal-workspace.tsx`**:
  - Matches `15. Pengaturan — Bahasa & Legal`:
    - Top row: `Bahasa Aplikasi` card (`✓ Bahasa Indonesia` / `English`) + `Tentang Aplikasi` card (`Paman Kasir Web v1.6.0 • © 2026 Andita Fahmi • GNU AGPLv3`).
    - Bottom card: Tabbed legal reader (`EULA (Perjanjian Pengguna)` | `Lisensi (GNU AGPLv3)`) with smooth scrollable document body.
- **[MODIFY] Core screens (`01`–`14`)**: Replace hardcoded Indonesian labels with `t("...")` calls from `useI18n()`.

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun test` passes `whatsapp-formatter.test.ts` + a key-parity test ensuring `messages-en.ts` defines every key present in `messages-id.ts`.
- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` pass with 0 errors.

### Manual & Visual Verification
- [ ] Switching between Grid and List view on `/kasir` persists across reload, displays exact active states/steppers, and matches `02b. Kasir — Tampilan Daftar`.
- [ ] Editing `Template WhatsApp` updates the live chat bubble immediately; clicking `Bagikan via WhatsApp` on `02. Kasir` and `05. Pratinjau Struk` opens a properly encoded `wa.me` link (or copies cleanly to clipboard).
- [ ] Switching `Bahasa Indonesia` ↔ `English` on `/pengaturan/bahasa-legal` updates all screens seamlessly without missing keys; both `EULA` and `Lisensi (GNU AGPLv3)` tabs scroll cleanly.
