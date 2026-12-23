# M5 — Settings Core, Tablet QA & Production Deploy

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `11. Pengaturan — Profil Toko`, `12. Pengaturan — Biaya Tambahan & Ubah Biaya`, `13. Pengaturan — Printer Thermal (58mm)` (`1280×800`)  
> **Target Effort:** ~34–44 work-hours (1 mid-level fullstack dev, ~1 week)  
> **Prerequisite:** [M3](M3-checkout-print-orders.md) & [M4](M4-menu-categories-variants.md)

---

## Objective

Complete **Phase 1 — Cashier MVP** by delivering core store configuration (`Profil Toko`, `Biaya Tambahan`, and Phase 1 **Browser 58mm Print** settings with `Cetak Uji`), hardening error/loading states across all Phase 1 screens, performing tablet touch QA, and containerizing the app for production HTTPS deployment.

---

## Scope

### In Scope
- **`11. Pengaturan — Profil Toko`** (`/pengaturan/profil-toko`): Store profile form (`Nama Toko`, `Alamat Toko`, `No. Telepon / WhatsApp Toko`) + live **Pratinjau Header Kasir** and **Pratinjau Header Struk 58mm** previews.
- **`12. Pengaturan — Biaya Tambahan & Ubah Biaya`** (`/pengaturan/biaya-tambahan`): All 4 charge rules without per-card delete buttons, search, and `460px` Add/Edit Charge drawer (`Persentase (%)`, `Nominal Tetap (Rp)`, `Nominal Bebas (Rp)`, `%`/`Rp` prefix, dual `Terapkan Otomatis` + `Aktif` toggle cards).
- **`13. Pengaturan — Printer Thermal (58mm)` (Phase 1 Scope)** (`/pengaturan/printer`): Browser 58mm Print settings card (`58mm / 32 kolom`, `Cetak Uji` printing a real 58mm test receipt with 32-column calibration ruler) + non-blocking "Web Bluetooth / WebUSB (Phase 2)" info card.
- Application-wide `loading.tsx` skeletons, `error.tsx` boundaries, form error handling, and tablet touch/keyboard QA.
- Production `Dockerfile` (Next.js `output: "standalone"`), `docker-compose.prod.yml` (PostgreSQL + persistent uploads volume + HTTPS reverse proxy), and Phase 1 release checklist.

### Out of Scope (Deferred to Phase 2)
- `Template WhatsApp` (`14`) and WhatsApp sharing buttons (M6).
- `Bahasa & Legal` (`15`) ID/EN switcher & EULA/AGPLv3 tabs (M6).
- Tablet Portrait register drawer (`17`, `18`) (M7).
- Live Web Bluetooth / WebUSB ESC/POS printer pairing (M8).

---

## Sub-Tasks & Work Breakdown

### M5.1 — `11. Pengaturan — Profil Toko` (~8–10h)

#### Files to Create / Modify
- **[NEW] `src/app/api/store/profile/route.ts`** (`GET`, `PATCH`):
  - Scoped to `session.storeId`; validates `{ name (min 2), address (min 5), phone (min 6) }` with `zod`.
  - Updates `Store` and calls `revalidatePath("/", "layout")` so `NavRail` initials, `/kasir` header, and 58mm receipt headers update immediately.
- **[MODIFY] `src/app/(protected)/pengaturan/profil-toko/page.tsx`** + **`src/components/settings/store-profile-workspace.tsx`**:
  - Matches `11. Pengaturan — Profil Toko`:
    - Left form card (`Nama Toko`, multiline `Alamat Toko`, `No. Telepon / WhatsApp Toko`, info tip, `Batal` + `Simpan Toko`).
    - Right live preview column (`344px`):
      - **Pratinjau Header Kasir**: reflects `Nama Toko` live as the user types.
      - **Pratinjau Header Struk 58mm**: calls M3's `formatThermalReceipt` live on the edited form state inside the `248px` monochrome paper stage.

---

### M5.2 — `12. Pengaturan — Biaya Tambahan & Ubah Biaya` (~10–12h)

#### Files to Create / Modify
- **[NEW] `src/app/api/charges/route.ts`** (`GET`, `POST`) & **`src/app/api/charges/[id]/route.ts`** (`PATCH`, `DELETE`):
  - Scoped to `session.storeId`; validates:
    - `name` (required)
    - `pricingType`: `"PERCENTAGE" | "FIXED" | "OPEN"`
    - `value`: `0..100` when `PERCENTAGE`, `>= 0` when `FIXED`, forced to `0` when `OPEN`
    - `autoApply: boolean` (forced to `false` when `OPEN` since open amounts are entered per order!)
    - `isActive: boolean`
  - Revalidates `/kasir` so new/edited charges appear immediately in Order Ticket toggle chips.
- **[MODIFY] `src/app/(protected)/pengaturan/biaya-tambahan/page.tsx`** + **`src/components/settings/charges-workspace.tsx`**:
  - Matches `12. Pengaturan — Biaya Tambahan & Ubah Biaya`:
    - Header (`Biaya Tambahan`, `{n} aturan dikonfigurasi`, `+ Tambah Biaya`), `SearchInput` (`Cari biaya tambahan...`), and charge cards **without per-card delete buttons** (delete lives inside the drawer header, matching v1.6.0).
    - `460px` `EditChargeDrawer`:
      - `Nama Biaya` input.
      - Non-overlapping `Tipe Harga` chips (`Persentase (%)`, `Nominal Tetap (Rp)`, `Nominal Bebas (Rp)`).
      - Dynamic value field: `%` prefix for `PERCENTAGE`, `Rp` prefix for `FIXED`, explanatory helper card for `OPEN` (`Nominal diisi langsung oleh kasir pada tiap pesanan`).
      - Two toggle switch cards: **`Terapkan Otomatis`** (`Sertakan otomatis pada setiap pesanan baru`) and **`Aktif`** (`Tersedia untuk dipilih di ringkasan pesanan`).
      - Delete button (edit mode) + `Batal` / `Simpan Biaya`.

---

### M5.3 — `13. Pengaturan — Printer 58mm` (Phase 1 Browser Print Scope) (~6–8h)

#### Files to Create / Modify
- **[MODIFY] `src/app/(protected)/pengaturan/printer/page.tsx`** + **`src/components/settings/printer-browser-workspace.tsx`**:
  - Active card: **Cetak Browser (Thermal 58mm)** (`Aktif` green badge, `Format kertas 58mm • 32 kolom • Kompatibel di semua browser termasuk iPadOS Safari & Android Chrome`) + **`Cetak Uji`** primary button.
  - Clicking **`Cetak Uji`** renders a dedicated 58mm test strip (`KOPI & CO.`, `*** UJI CETAK 58MM ***`, 32-column calibration line `12345678901234567890123456789012`, timestamp WIB) and triggers `window.print()`.
  - Compact setup guide card (tips for Chrome/Safari print dialog: Paper size `58mm`, Margins `None`, Disable Headers/Footers).
  - Clean roadmap notice card for **Web Bluetooth / WebUSB ESC/POS (Phase 2 — M8)** so cashiers/owners understand direct pairing is planned next.

---

### M5.4 — Phase 1 QA, Error Handling & Production Deployment (~10–14h)

#### Files to Create / Modify
- **[MODIFY] `next.config.ts`**: Enable `output: "standalone"` for lean Docker production images.
- **[NEW] `src/app/(protected)/loading.tsx`** & **`src/app/(protected)/error.tsx`**: Consistent M3 Teal loading skeletons and Bahasa Indonesia error recovery (`Terjadi kesalahan — Coba Lagi`).
- **[NEW] `Dockerfile`**: Multi-stage Bun + Node/Next standalone build (includes `prisma generate` + `sharp` runtime libs + non-root user).
- **[NEW] `docker-compose.prod.yml`**: App container + PostgreSQL 16 + persistent volumes (`pgdata`, `uploads`) + Caddy reverse proxy (automatic HTTPS, also required later for Web Bluetooth/WebUSB in M8!).
- **[NEW] `docs/deployment.md`**: Concise solo-dev runbook (env setup, `prisma migrate deploy`, backup `pg_dump`, rollback steps).

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun test`, `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` all pass with 0 errors.
- [ ] `docker build -t paman-kasir-web:phase1 .` succeeds and boots cleanly against PostgreSQL.

### Manual & End-to-End Phase 1 MVP Walkthrough
- [ ] Update `Profil Toko` → verify live Kasir header & 58mm receipt previews match, save, and verify `/kasir` header and printed receipts reflect the new store info.
- [ ] Add/edit a `Persentase`, `Nominal Tetap`, and `Nominal Bebas` charge → verify `/kasir` Order Ticket chips update and calculate exact IDR totals.
- [ ] Run `Cetak Uji` on `/pengaturan/printer` → verify 32-character calibration ruler aligns cleanly at 58mm width in browser print preview.
- [ ] Complete a full real-world shift simulation on a tablet (`1280×800`): Sign in → Add menu + upload photo → Reorder categories → Sell variant order with discount + PB1/Service/Ongkir → Checkout Cash + print 58mm receipt → Verify `/pesanan` KPIs + reprint → Sign out.
