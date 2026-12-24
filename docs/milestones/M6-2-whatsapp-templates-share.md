# M6-2 — `14. Pengaturan — Template WhatsApp` & Share Integration

> **Parent Milestone:** [M6-list-view-whatsapp-i18n-legal.md](M6-list-view-whatsapp-i18n-legal.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `14. Pengaturan — Template WhatsApp`  
> **Previous Chunk:** [M6-1-list-view.md](M6-1-list-view.md)  
> **Next Chunk:** [M6-3-i18n-core-bahasa-legal.md](M6-3-i18n-core-bahasa-legal.md)

---

## Objective

Implement Web-native WhatsApp sharing (`wa.me` + clipboard copy fallback) and `/pengaturan/whatsapp` template configuration using the mobile app's exact plain-text message format across mobile, tablet, and desktop.

---

## Locked Message Format (Plain Text, No `*bold*` Markdown)

```text
Kopi & Co.
Jl. Senopati No. 45, Jakarta Selatan
+62 812-3456-7890

Order #ORD-001 (UNSETTLED)
2026-12-06 09:22
Customer: Andita
Note: Frozen

* 2x Menu Mix 15 — Rp 76.000
  Ops1 • Ops2

Subtotal: Rp 76.000
Discount: -Rp 3.000
Ongkir: Rp 25.000
Total: Rp 98.000

Transfer via:
BCA a/n Ujang Useo
89931038000

Thank you! by PamanKasir
```

---

## Scope

### In Scope

- `formatWibIsoMinutes(value)` in `src/lib/pos/wib-date.ts` (`YYYY-MM-DD HH:mm` in WIB / UTC+7).
- `src/lib/pos/whatsapp-formatter.ts` + `src/lib/pos/__tests__/whatsapp-formatter.test.ts`:
  - `formatOrderForWhatsApp(...)` matching the exact plain-text structure above (supports `language?: "ID" | "EN"`, defaulting to `"ID"`).
  - `shareViaWhatsApp({ text, channel })` opening `https://wa.me/?text=...` (`noopener,noreferrer`) or falling back to clipboard (`navigator.clipboard.writeText` with off-screen `textarea` + `execCommand("copy")` fallback for local HTTP LAN origins).
- `WhatsappChannel` type, `StoreWhatsappDto`, `getStoreWhatsappSettings`, and `updateStoreWhatsappSchema` (`max 1000` chars).
- `GET` / `PATCH /api/store/whatsapp` scoped to `session.storeId`.
- `/pengaturan/whatsapp` workspace (`src/components/settings/whatsapp-template-workspace.tsx`) with `MobileTopBar` / `MobileActionBar`, channel selector cards, template editor, info tip, and live WhatsApp chat-bubble preview.
- Wire WhatsApp share buttons in all 3 places (mobile & desktop):
  1. `/kasir` `OrderTicketPanel` (`48×48` green icon button beside `Lanjut Bayar` / `Bayar`, disabled when cart empty).
  2. `ReceiptPreviewModal` (draft & settled, removing `hidden ... md:inline-flex` and `disabled`).
  3. `/pesanan` `OrderDetailPane` (full-width `Bagikan via WhatsApp` button above `Cetak Ulang Struk`).

### Out of Scope

- Android-only app chooser dialog (`WhatsApp` vs `WhatsApp Business`).
- i18n provider and `Bahasa & Legal` page (`M6-3` / `M6-4`).

---

## Files to Create / Modify

- **[NEW] `src/lib/pos/whatsapp-formatter.ts`**
- **[NEW] `src/lib/pos/__tests__/whatsapp-formatter.test.ts`**
- **[NEW] `src/app/api/store/whatsapp/route.ts`**
- **[NEW] `src/components/settings/whatsapp-template-workspace.tsx`**
- **[MODIFY] `src/lib/pos/wib-date.ts`**, **`src/lib/pos/types.ts`**, **`src/lib/pos/queries.ts`**
- **[MODIFY] `src/lib/settings/types.ts`**, **`src/lib/settings/queries.ts`**, **`src/lib/settings/schemas.ts`**, **`src/lib/settings/__tests__/settings-schemas.test.ts`**
- **[MODIFY] `src/app/(protected)/pengaturan/whatsapp/page.tsx`**, **`src/app/(protected)/kasir/pembayaran/page.tsx`**, **`src/app/(protected)/pesanan/page.tsx`**
- **[MODIFY] `src/components/pos/order-ticket-panel.tsx`**, **`src/components/pos/pos-register-workspace.tsx`**, **`src/components/pos/receipt-preview-modal.tsx`**
- **[MODIFY] `src/components/orders/order-detail-pane.tsx`**, **`src/components/orders/orders-history-workspace.tsx`**

---

## Verification Checklist

- [ ] `whatsapp-formatter.test.ts` and `updateStoreWhatsappSchema` tests pass via `bun test`.
- [ ] `bun run typecheck`, `bun run lint`, targeted `bunx prettier --check`, and `bun run build` pass.
- [ ] Editing template updates live chat bubble immediately; sharing works on `/kasir`, `ReceiptPreviewModal` (draft & settled), and `/pesanan` across mobile and desktop.
