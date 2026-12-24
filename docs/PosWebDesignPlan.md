# Plan

Design [pos-web.figcraft](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/pos-web.figcraft) as a touch-friendly Web, Tablet, and Mobile Web POS UI/UX adaptation of [pos-mobile.figcraft](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/pos-mobile.figcraft) (**Paman Kasir Compose UI v1.6.0**, 23 screens), pairing **Paman Kasir** platform branding (`Kopi & Co.` active store — `Jl. Senopati No. 45, Jakarta Selatan`, `+62 812-3456-7890`) with the Material Design 3 Teal (`#006A60`) light palette, `Inter` + `DejaVu Sans Mono` typography, and Bahasa Indonesia UI labels. Consolidate desktop/tablet workflows into an `88px` left navigation rail (`Kasir`, `Pesanan`, `Menu`, `Pengaturan`), split-pane register (Grid & List views), 2-column keypad payment view, master-detail order history, right slide-over CRUD drawers, and a `240px` left secondary settings sidebar across `1280×800` landscape and `768×1024` portrait tablet frames, while providing full `390×844` Mobile Web parity (4-tab bottom navigation, 2-step cart sheet + full-screen order detail, OS numeric keypad payment, KPI-enhanced order history + full-screen transaction detail, 3-tab Menu management, and web-native Settings hub with `Keluar`) across **4 pages and 44 frames**.

## Scope

- **In**:
  - FigCraft file at [pos-web.figcraft](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/pos-web.figcraft) structured into **4 pages** (**44 frames** total): `1. Design System & Components`, `2. Web & Tablet Landscape (1280×800)`, `3. Tablet Portrait (768×1024)`, and `4. Mobile Web (390×844)`.
  - Reusable M3 Teal (`#006A60`) tokens and FigCraft main components (`NavRail`, `SettingsSidebar`, `BottomNav-Mobile`, `Card/Product-Mobile`, `TopBar-Mobile`, `CartBar-Mobile`, `Buttons`, `Filter & Selection Chips`, `Inputs`, `Toggle Switch`, `Qty Stepper`, `Card/Product` with `Default`/`Selected` states, `Row/TicketItem`, `Badge/Aktif`) with `44px+` touch targets on a `4px` spacing grid.
  - **16 Landscape (`1280×800`) frames (4×4 canvas grid)**:
    1. `01. Masuk` — 2-column Deep Teal Paman Kasir brand hero + Email/Password & Google SSO card.
    2. `02. Kasir` — 3×3 product catalog with Grid/List toggle next to search + persistent `400px` right Order Ticket (`Makan di Tempat / Bawa Pulang`, compact customer & note inputs, line items, compact `Diskon` & `Biaya Tambahan` toggle chips, PB1/Service breakdown, `WhatsApp` icon button + `Lanjut Bayar`).
    3. `02b. Kasir — Tampilan Daftar` — Compact horizontal list view of active menu items (`18. Sales (List View)`) with List toggle active and persistent `400px` Order Ticket.
    4. `03. Kasir — Pilih Varian` — Centered modal for required/optional variant groups (no `(+Rp 0)` on free options), leading note icon on `Catatan Item (Opsional)`, and qty stepper over dimmed live register backdrop.
    5. `04. Pembayaran` — 2-column checkout with Order/Charges summary on the left, `Pratinjau Struk` button with printer icon in header, and left-aligned `Total Tagihan`, live `Kembalian`, `Tunai / QRIS / Kartu`, quick cash chips, and 4×3 touch numeric keypad on the right.
    6. `05. Pembayaran — Pratinjau Struk` — Centered modal with narrow `248px` monochrome 58mm / 32-column `DejaVu Sans Mono` thermal receipt preview (`*** BELUM LUNAS ***`), `Bagikan via WhatsApp` button, and `Tutup` / `Cetak Struk` actions.
    7. `06. Pesanan` — Master-detail split view with daily KPI strip, `18 transaksi selesai` subtitle & filterable order list on the left, and selected `#ORD-018` receipt breakdown + `Cetak Ulang Struk` on the right.
    8. `07. Menu — Daftar Menu` — Sub-tabbed catalog (`Daftar Menu | Kategori | Varian`) with search, category chips, structured table, active switch, status badge, and `+ Tambah Menu`.
    9. `08. Menu — Ubah Menu` — `460px` right slide-over editor drawer over `Daftar Menu` (`Ketuk untuk tambah foto produk`, `Tingkat Gula` variant chip, active toggle).
    10. `09. Menu — Kategori & Ubah Kategori` — Sub-tab `Kategori`, reorderable category list (`Kopi`, `Teh`, `Roti & Kue`) + `460px` right slide-over Add/Edit Category drawer.
    11. `10. Menu — Varian & Ubah Varian` — Sub-tab `Varian`, variant groups list (no `(+Rp 0)` on free pills) + `460px` right slide-over Edit Variant drawer with non-overlapping `Aturan Pilihan` chips (`Opsional (0–1)`, `Wajib (1)`, `Banyak (0+)`, `Kustom`) and `+Rp` option rows.
    12. `11. Pengaturan — Profil Toko` — `240px` left secondary settings sidebar (`Profil Toko`, `Biaya Tambahan`, `Printer 58mm`, `Template WhatsApp`, `Bahasa & Legal`, `v1.6.0` footer) + 2-column store profile form & live POS header / 58mm receipt preview.
    13. `12. Pengaturan — Biaya Tambahan & Ubah Biaya` — All 4 charge rules (`Pajak (PB1) 10%`, `Biaya Layanan 5%`, `Biaya Kemasan Rp 2.000`, `Ongkir`, no per-card delete buttons) + `460px` right slide-over Edit Charge drawer (`Persentase (%)`, `Nominal Tetap (Rp)`, `Nominal Bebas (Rp)`, `%` prefix, `Terapkan Otomatis` + `Aktif` toggle cards).
    14. `13. Pengaturan — Printer Thermal (58mm)` — Web-native adaptation (`Web Bluetooth / USB Thermal` paired list `RPP02N` & `MPT-II 58mm`, `Hubungkan Printer Baru`, `Cetak Uji`, `Putuskan`, plus `Cetak Browser 58mm` fallback toggle).
    15. `14. Pengaturan — Template WhatsApp` — Web-native adaptation (`WhatsApp Web (wa.me)` / `Salin Pesan`, appended payment message template editor, and live WhatsApp chat-bubble preview; omits Android app chooser).
    16. `15. Pengaturan — Bahasa & Legal` — Combined `Bahasa Indonesia / English` switcher, `Paman Kasir v1.6.0` about strip, and tabbed `EULA | Lisensi AGPLv3` legal document reader.
  - **3 Portrait Tablet (`768×1024`) frames**:
    17. `16. Masuk (Tablet Portrait)` — Stacked Deep Teal brand header + centered sign-in card.
    18. `17. Kasir (Tablet Portrait)` — `88px` Nav Rail + Grid/List toggle + 2-column product grid + sticky bottom summary bar (`Detail Pesanan (3) | Rp 117.300 →`).
    19. `18. Kasir — Drawer Pesanan (Tablet Portrait)` — `420px` right slide-over Order Ticket drawer with `Diskon`, `Biaya Tambahan` chips, and `WhatsApp` + `Lanjut Bayar`.
  - **25 Mobile Web (`390×844`) frames on Page 4 (5×5 canvas grid)**:
    20. `M01. Masuk` — Compact Deep Teal (`#006A60`) brand header + rounded white Email/Password & Google SSO sign-in sheet.
    21. `M02. Kasir` — Mobile header (`Kopi & Co.`, `3 Item` badge), search + Grid/List toggle (`Grid` active), horizontal category chips, 2-column product grid, `CartBar-Mobile`, and `BottomNav-Mobile (Kasir)`.
    22. `M02b. Kasir — Tampilan Daftar` — Mobile sales register with `List` toggle active, compact horizontal item rows + inline qty steppers, `CartBar-Mobile`, and `BottomNav-Mobile (Kasir)`.
    23. `M03. Kasir — Pilih Varian` — Bottom sheet over dimmed register for required/optional variant groups (omitting `(+Rp 0)` on free options), item note with leading icon, qty stepper, and `Tambah • Rp 40.000`.
    24. `M04. Kasir — Daftar Keranjang` — Quick cart summary bottom sheet (`Keranjang Saat Ini`, `Hapus`, itemized rows with inline `−`/`+`, and `Detail Pesanan (3) | Rp 117.300 →`).
    25. `M05. Kasir — Detail Pesanan` — Full-screen order review (`Makan di Tempat / Bawa Pulang`, `Nama Pelanggan`, `Diskon`, `Catatan Pesanan`, `Biaya Tambahan` chips, itemized list + `+ Tambah lagi`, totals card, and `WhatsApp` + `Bayar • Rp 117.300`).
    26. `M06. Pembayaran` — Mobile checkout with Teal `Total Tagihan` banner (`Rp 117.300`), `Tunai / QRIS / Kartu`, `Uang Cepat` chips, OS numeric keypad `Uang Diterima` field (`Rp 150.000`), green `Kembalian` card (`Rp 32.700`), `Pratinjau Struk`, and `Konfirmasi Pembayaran • Rp 117.300`.
    27. `M07. Pembayaran — Pratinjau Struk` — Centered modal with narrow `248px` monochrome 58mm / 32-column `DejaVu Sans Mono` thermal receipt (`*** BELUM LUNAS ***`, `#ORD-018`), `Bagikan via WhatsApp`, and `Tutup` / `Cetak Struk`.
    28. `M08. Pesanan` — Completed orders list with 3-column daily KPI strip (`Total Penjualan Rp 1,84 jt`, `Transaksi 18`, `Rata-rata Rp 102 rb`), search, filter chips, `#ORD-018`–`#ORD-015` cards, and `BottomNav-Mobile (Pesanan)`.
    29. `M09. Pesanan — Detail Transaksi` — Full-screen completed transaction breakdown (`#ORD-018 • Alex`, `Lunas` badge, metadata & order note, itemized rows, Subtotal/PB1/Layanan/Total/Tunai/Kembalian, `Bagikan via WhatsApp`, and `Cetak Ulang Struk`).
    30. `M10. Menu — Daftar Menu` — 3-tab Menu hub (`Daftar Menu` active | `Kategori` | `Varian`), `+ Tambah` pill, search, category chips, vertical menu cards with `Aktif`/`Nonaktif` badges, switches, edit buttons, and `BottomNav-Mobile (Menu)`.
    31. `M11. Menu — Ubah Menu` — Full-screen menu item editor (photo upload box, `Nama Menu`, `Harga Jual`, `Kategori` chips, `Tautkan Varian` chips + `Kelola →`, `Aktif di Kasir` switch card, and `Batal` / `Simpan Menu`).
    32. `M12. Menu — Kategori` — `Kategori` sub-tab active with search, drag-to-reorder hint, and reorderable category cards (`Kopi`, `Teh`, `Roti & Kue`) with edit & delete actions.
    33. `M13. Menu — Ubah Kategori` — Bottom sheet over dimmed category list (`Nama Kategori`, `Urutan Tampilan`, linked menu pills preview, and `Batal` / `Simpan Kategori`).
    34. `M14. Menu — Varian` — `Varian` sub-tab active with search and variant group cards (`Ukuran Gelas`, `Pilihan Susu`, `Tingkat Gula`, omitting `(+Rp 0)` on free pills).
    35. `M15. Menu — Ubah Varian` — Full-screen variant group editor (`Nama Grup Varian`, 2×2 `Aturan Pilihan` chips, dynamic option rows + `+ Tambah Pilihan`, and `Batal` / `Simpan Varian`).
    36. `M16. Pengaturan (Hub)` — Mobile settings hub with grouped navigation rows (`Profil Toko`, `Biaya Tambahan`, `Printer Thermal (58mm)`, `Template WhatsApp`, `Bahasa`, `EULA`, `Lisensi (AGPLv3)`), store account strip (`Kopi & Co. • Paman Kasir v1.6.0`), outlined danger `Keluar` button, and `BottomNav-Mobile (Pengaturan)`.
    37. `M17. Pengaturan — Profil Toko` — Store identity form (`Kopi & Co.`, `Jl. Senopati No. 45, Jakarta Selatan`, `+62 812-3456-7890`) with live 58mm thermal header preview and `Batal` / `Simpan Toko`.
    38. `M18. Pengaturan — Biaya Tambahan` — All 4 charge cards (`Pajak (PB1) 10%`, `Biaya Layanan 5%`, `Biaya Kemasan Rp 2.000`, `Ongkir`, edit icon only) + `+ Tambah`.
    39. `M19. Pengaturan — Ubah Biaya` — Full-screen charge rule editor (`Nama Biaya`, `Tipe Harga` chips, `%` value input, `Terapkan Otomatis` & `Aktif` switch cards, and `Batal` / `Simpan Biaya`).
    40. `M20. Pengaturan — Printer Thermal (58mm)` — Web-native thermal printer settings (`Cetak Browser 58mm` fallback switch, `Terhubung: RPP02N` green status banner, `RPP02N` & `MPT-II 58mm` paired list, `+ Hubungkan Printer Baru`, and `Putuskan` / `Cetak Uji`).
    41. `M21. Pengaturan — Template WhatsApp` — Web-native share method radio card (`WhatsApp Web (wa.me)` / `Salin Pesan ke Clipboard`), `Pesan Tambahan` textarea, live green WhatsApp chat-bubble preview, and `Batal` / `Simpan Pengaturan`.
    42. `M22. Pengaturan — Pilih Bahasa` — Language selector bottom sheet (`Bahasa Indonesia` active / `English`) over dimmed `Pengaturan` hub.
    43. `M23. Pengaturan — EULA` — Full-screen scrollable Bahasa Indonesia `End User License Agreement (EULA)` reader.
    44. `M24. Pengaturan — Lisensi (AGPLv3)` — Full-screen scrollable `GNU AFFERO GENERAL PUBLIC LICENSE` v3 reader.
  - Visual & layout audit via FigCraft `design.audit` and rendered screenshots after each bite.
- **Out**:
  - Next.js / React / Tailwind CSS implementation under `src/` (deferred until after `.figcraft` design review).
  - Android-only app chooser (`17. WhatsApp Chooser`) and dark mode / PIN keypad login.
  - Edits to the existing [pos-mobile.figcraft](file:///home/anditakf/Workspace/playground/nextjs/paman-kasir-web/docs/pos-mobile.figcraft) reference file.

## Action Items

- [x] Initialize `docs/pos-web.figcraft` with 3 pages (`1. Design System & Components`, `2. Web & Tablet Landscape (1280×800)`, `3. Tablet Portrait (768×1024)`) and configure M3 Teal (`#006A60`) design tokens, `Inter` typography scale, and `4px` spacing / `44px+` touch rules.
- [x] Create reusable Bahasa Indonesia main components on Page 1 (`88px` Paman Kasir `NavRail`, Buttons, Filter & Selection Chips, Text Inputs, Toggle Switch, Qty Stepper, `Card/Product` with `Default`/`Selected` variants, and `Row/TicketItem`).
- [x] Design Frames `01`–`08` baseline (`01. Masuk`, `02. Kasir`, `03. Kasir — Pilih Varian`, `04. Pembayaran`, `05. Pembayaran — Pratinjau Struk` 58mm thermal, `06. Pesanan`, `07. Menu — Daftar Menu`, `08. Menu — Ubah Menu`).
- [x] **Bite A**: Retrofit Frames `02`–`08` to v1.6.0 parity (Grid/List toggle, Order Ticket `Diskon` + `Biaya Tambahan` chips + `WhatsApp` button, remove `(+Rp 0)` on free options, note/printer icons, `Bagikan via WhatsApp` on `05`, `Jl. Senopati No. 45` / `+62 812-3456-7890` store info, `18 transaksi selesai` subtitle) and add **`02b. Kasir — Tampilan Daftar`** (`1280×800`), arranged on a 4×4 canvas grid.
- [x] **Bite B**: Design Frames **`09. Menu — Kategori & Ubah Kategori`** and **`10. Menu — Varian & Ubah Varian`** (`1280×800`) using unified `Menu` sub-tabs and `460px` right slide-over drawers.
- [x] **Bite C**: Add reusable `SettingsSidebar` component on Page 1 and design Frames **`11. Pengaturan — Profil Toko`** and **`12. Pengaturan — Biaya Tambahan & Ubah Biaya`** (`1280×800`).
- [x] **Bite D**: Design Frames **`13. Pengaturan — Printer Thermal (58mm)`**, **`14. Pengaturan — Template WhatsApp`**, and **`15. Pengaturan — Bahasa & Legal`** (`1280×800`).
- [x] **Bite E**: Design Frames **`16`–`18`** on Page 3 (`768×1024` Portrait Tablet: stacked `Masuk`, 2-column `Kasir` with Grid/List toggle & split bottom cart bar, and `Kasir — Drawer Pesanan` slide-over ticket).
- [x] **Mobile Bite 1**: Add 4 reusable mobile components on Page 1 (`BottomNav-Mobile` 4-tab set, `Card/Product-Mobile` 2-state set, `TopBar-Mobile`, `CartBar-Mobile`), initialize Page 4 (`4. Mobile Web (390×844)`), and design Row 0 Frames **`M01`–`M04`** (`M01. Masuk`, `M02. Kasir`, `M02b. Kasir — Tampilan Daftar`, `M03. Kasir — Pilih Varian`, `M04. Kasir — Daftar Keranjang`).
- [x] **Mobile Bite 2**: Design Row 1 Frames **`M05`–`M09`** (`M05. Kasir — Detail Pesanan`, `M06. Pembayaran`, `M07. Pembayaran — Pratinjau Struk`, `M08. Pesanan` with daily KPI strip, `M09. Pesanan — Detail Transaksi`).
- [x] **Mobile Bite 3**: Design Row 2 Frames **`M10`–`M14`** (`M10. Menu — Daftar Menu`, `M11. Menu — Ubah Menu`, `M12. Menu — Kategori`, `M13. Menu — Ubah Kategori` sheet, `M14. Menu — Varian`).
- [x] **Mobile Bite 4**: Design Row 3 Frames **`M15`–`M19`** (`M15. Menu — Ubah Varian`, `M16. Pengaturan (Hub)` with store account strip & `Keluar`, `M17. Pengaturan — Profil Toko`, `M18. Pengaturan — Biaya Tambahan`, `M19. Pengaturan — Ubah Biaya`).
- [x] **Mobile Bite 5**: Design Row 4 Frames **`M20`–`M24`** (`M20. Pengaturan — Printer Thermal (58mm)`, `M21. Pengaturan — Template WhatsApp`, `M22. Pengaturan — Pilih Bahasa`, `M23. Pengaturan — EULA`, `M24. Pengaturan — Lisensi (AGPLv3)`).
- [x] Verify all 4 pages and 44 frames with FigCraft `design.audit`, `design.assert`, and rendered `screenshot` inspections (`0` high-severity findings, `4px` grid alignment, WCAG AA contrast, Bahasa Indonesia copy consistency, zero overlap/clipping), save `docs/pos-web.figcraft`, and publish final Walkthrough artifact.

## Open Questions

- None — all scope, viewport, settings sidebar, web-native printer/WhatsApp adaptation, and legal document decisions are resolved.
