# M5b-3 — Mobile Web Pembayaran & Pesanan (`M06`–`M09`)

> **Parent Milestone:** [M5b-mobile-web.md](M5b-mobile-web.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page `4. Mobile Web (390×844)`, frames `M06`, `M07`, `M08`, `M09`  
> **Target Effort:** ~11–14h (maps original `M5b.4` + `M5b.5`)  
> **Prerequisite:** [M5b-1](M5b-1-foundation-shell.md) (recommended to test end-to-end after [M5b-2](M5b-2-kasir.md))

---

## Objective

Restyle checkout (`M06`), thermal receipt preview (`M07`), order history (`M08`), and transaction detail (`M09`) for phones (`< md`), using the phone's native numeric keypad for cash entry, compact KPI formatting, and a single combinable filter chip row.

---

## Scope & Key Decisions

- **`M06` Cash numeric input:** Plain numeric digits while editing (`type="text"`, `inputMode="numeric"`, `pattern="[0-9]*"`) with a formatted `Rp …` helper/readout so the mobile caret never jumps. `TouchNumericKeypad` is shown only from `md` up.
- **`M07` Receipt preview:** Hide the existing disabled `"Bagikan via WhatsApp (Segera Hadir)"` button on mobile (`hidden md:inline-flex`); keep it unchanged on `md+`.
- **`M08` Single filter chip row:** One horizontally scrolling row on mobile keeping **combinable AND filters** — `Semua` (resets both filters), `Makan di Tempat`, `Bawa Pulang`, subtle vertical divider, then `Tunai`, `QRIS`, `Kartu`.
- **Out of scope:** WhatsApp share actions on `M07`/`M09` (M6).

---

## Files to Create / Modify

### Pembayaran & Pratinjau Struk (`M5b.4`)

- **[MODIFY] `src/components/pos/payment-checkout-workspace.tsx`** (`M06`)
  - `MobileTopBar` (`← Pembayaran`, back link to `/kasir`); existing desktop `<header>` gets `hidden md:flex`.
  - Left order-summary column `hidden md:flex`; add mobile-only teal **Total Tagihan** summary card (`md:hidden`) displaying `Total Tagihan • {customer} ({orderType})`, `text-3xl` total, and `Subtotal … + PB1 … + Layanan …` line.
  - `Metode Pembayaran`: 3 equal icon-top tiles on mobile (`flex-col md:flex-row`).
  - `Uang Cepat`: wrapping chips reusing `getQuickCashOptions`.
  - `Uang Diterima`:
    - Mobile (`md:hidden`): `Input` with `type="text"`, `inputMode="numeric"`, `pattern="[0-9]*"`, plain numeric digits value, `Papan angka ponsel` helper text, formatted `Rp …` readout, and `123` adornment feeding existing `cashOverride` / `cashReceivedIdr`.
    - Desktop/tablet (`hidden md:block`): existing readout + `TouchNumericKeypad`.
  - Mobile green `Kembalian` (or red `Kekurangan`) card showing `Tunai diterima Rp …`.
  - `MobileActionBar`: stacked outlined `Pratinjau Struk` + primary `Konfirmasi Pembayaran • Rp …`. Hide inline desktop CTA below `md` (`hidden md:inline-flex`).
- **[MODIFY] `src/components/pos/receipt-preview-modal.tsx`** (`M07`)
  - Mobile sizing: `mx-4` / `max-h-[90dvh]`; use `footerClassName` (migrated in M5b-1).
  - Hide disabled `"Bagikan via WhatsApp (Segera Hadir)"` button on mobile (`hidden md:inline-flex`).
  - Centered `248px` thermal paper preview (`32 kolom`) and `Tutup`/`Pesanan Baru` + `Cetak Struk` footer buttons.

### Pesanan (`M5b.5`)

- **[MODIFY] `src/lib/format.ts`**
  - Add `formatIdrCompact(amount: number): string`:
    - `< 1_000` → `Rp {n}` (e.g. `Rp 500`)
    - `1_000 .. 999_999` → `Rp {n} rb` (up to 1 decimal, comma decimal, strip trailing `,0`, e.g. `Rp 102 rb`, `Rp 12,5 rb`)
    - `>= 1_000_000` → `Rp {n} jt` (up to 2 decimals, comma decimal, strip trailing zeros, e.g. `Rp 1,84 jt`)
    - Handle `0`, rounding boundaries (e.g. `999_950` → `Rp 1 jt`), and negative amounts cleanly.
- **[NEW] `src/lib/__tests__/format.test.ts`**
  - Unit tests covering `0`, `< 1k`, `1k`, `12.5k`, `102k`, `999_950`, `1M`, `1.84M`, and negatives.
- **[MODIFY] `src/components/orders/orders-history-workspace.tsx`** (`M08`)
  - Mobile header: `Pesanan` / `{kpi.completedCount} transaksi selesai • {presetLabel}` + calendar `{presetLabel}` pill button (`md:hidden`) opening date presets inside a `Modal mobileSheet`. Keep `<select>` for `md+`.
  - KPI strip: compact `p-3 md:px-4 md:py-3.5`, `text-base md:text-lg` values; render `formatIdrCompact` on mobile (`md:hidden`) and full `formatIdr` on `md+` (`hidden md:inline`).
  - Filter chips:
    - Mobile (`md:hidden`): **one horizontally scrolling row** (`flex-nowrap overflow-x-auto scrollbar-none -mx-4 px-4`) containing `Semua` (resets both filters, active only when both are `"ALL"`), `Makan di Tempat`, `Bawa Pulang`, vertical divider (`h-5 w-px shrink-0 bg-border-strong`), then `Tunai`, `QRIS`, `Kartu` (combinable AND selection preserved).
    - Desktop/tablet (`hidden md:flex`): existing 2 filter rows unchanged.
  - Order cards on mobile: receipt icon tile, `#ORD-018 • Alex`, `22:30 • Makan di Tempat • Tunai`, `Lunas` badge, total + chevron (`ChevronRight`).
  - Use `useIsMobile()` so mobile card tap opens `SlideOverDrawer` (`mobileVariant="fullscreen"`, `Lunas` badge in `headerActions`) and tablet `< lg` opens the right drawer.
- **[MODIFY] `src/components/orders/order-detail-pane.tsx`** (`M09`)
  - Grouped mobile cards: customer/meta + note chip, `Rincian Item ({totalQty})`, totals card with teal `Total Tagihan` and green `Kembalian`, sticky primary **`Cetak Ulang Struk`** with `pb-safe`.
  - Hide duplicate `Lunas` badge in body when rendered inside the mobile fullscreen drawer (`headerActions` shows it).

---

## Verification Checklist

- [ ] `bun test` (including new `format.test.ts`), `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` pass with 0 errors.
- [ ] At `390×844` and `360×800`:
  - `M06` triggers numeric phone keypad, updates `Kembalian` / `Kekurangan` live without caret jumping, hides `TouchNumericKeypad`, and submits cleanly.
  - `M07` hides the disabled WhatsApp button, displays `248px` paper cleanly, and prints 58mm.
  - `M08` date pill opens bottom sheet, KPI values use compact format (`Rp 1,84 jt`, `Rp 102 rb`), single chip row combines `Tipe` + `Bayar` filters and `Semua` resets both.
  - `M09` opens fullscreen with `←` back arrow, `Lunas` badge in header, and sticky `Cetak Ulang Struk`.
- [ ] Regression at `768×1024` and `1280×800`: 2-column checkout, `TouchNumericKeypad`, disabled WhatsApp preview button in `ReceiptPreviewModal`, 2-row Pesanan filters, and `460px` detail pane behave unchanged.
