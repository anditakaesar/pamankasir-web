# M4 — Menu, Categories & Variants Backoffice

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `07. Menu — Daftar Menu`, `08. Menu — Ubah Menu`, `09. Menu — Kategori & Ubah Kategori`, `10. Menu — Varian & Ubah Varian` (`1280×800`)  
> **Target Effort:** ~40–50 work-hours (1 mid-level fullstack dev, ~1–1.5 weeks)  
> **Prerequisite:** [M1 — Foundation, Prisma Schema, Auth & App Shell](M1-foundation-auth-shell.md)

---

## Objective

Deliver full self-service catalog management under `/menu`: unified `Daftar Menu | Kategori | Varian` sub-tabs, product photo uploads via a swappable `StorageProvider` (`sharp` WebP resizing), optimistic active/inactive toggling, drag-and-drop category ordering, and non-overlapping variant rule & `+Rp` option editors that immediately sync to `/kasir`.

---

## Scope

### In Scope
- `StorageProvider` interface + `LocalDiskStorageProvider` using `sharp` (resize to `512×512` WebP, EXIF strip, `5MB` cap, strict MIME validation) and authenticated/safe file serving route.
- Unified `Menu` layout (`Kelola Menu` header + `Daftar Menu | Kategori | Varian` sub-tab bar).
- **`07. Menu — Daftar Menu`** (`/menu`): Search, category filter chips, structured catalog table, `Aktif` / `Nonaktif` badges, optimistic `Aktif di Kasir` switch, and `+ Tambah Menu`.
- **`08. Menu — Ubah Menu`**: `460px` right slide-over drawer (Add & Edit) with product image dropzone (`Ketuk untuk tambah foto produk`), `Nama Menu`, `Harga Dasar` (`Rp`), `Kategori` chips, `Tautkan Varian` chips (`Kelola →`), `Aktif di Layar Kasir` toggle, and delete confirmation.
- **`09. Menu — Kategori & Ubah Kategori`** (`/menu/kategori`): Search, reorderable category rows (`Urutan #1/#2/#3`) with drag-and-drop + touch fallback buttons, and `460px` Add/Edit Category drawer showing linked menu items.
- **`10. Menu — Varian & Ubah Varian`** (`/menu/varian`): Search, variant group cards (free pills omitting `(+Rp 0)`), and `460px` Add/Edit Variant drawer with 2×2 `Aturan Pilihan` chips (`Opsional (0–1)`, `Wajib (1)`, `Banyak (0+)`, `Kustom`) and dynamic `Opsi Varian` (`+Rp`) rows.

### Out of Scope
- S3 / Cloudflare R2 storage adapter implementation (interface is ready; swap in post-MVP when scaling to multi-instance hosting).
- Bulk CSV import/export or inventory stock tracking.

---

## Sub-Tasks & Work Breakdown

### M4.1 — `StorageProvider` & Product Image Upload Pipeline (~6–8h)

#### Dependencies to Add
```bash
bun add sharp @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities
```

#### Files to Create
- **[NEW] `src/lib/storage/types.ts`**: `StorageProvider` interface (`saveMenuImage({ storeId, buffer, mimeType }) -> { key, url }`, `delete(key)`).
- **[NEW] `src/lib/storage/local-disk.ts`**:
  - Validates MIME type (`image/jpeg`, `image/png`, `image/webp`) and max size (`5MB`).
  - Uses `sharp(buffer).rotate().resize(512, 512, { fit: "cover" }).webp({ quality: 82 }).toBuffer()` to normalize & strip EXIF metadata.
  - Writes to `${process.env.UPLOAD_DIR}/${storeId}/${uuid}.webp` and returns URL `/api/uploads/${storeId}/${uuid}.webp`.
- **[NEW] `src/lib/storage/index.ts`**: Factory returning `LocalDiskStorageProvider` (swappable to S3/R2 via env var later).
- **[NEW] `src/app/api/uploads/menu-image/route.ts`**: `POST` authenticated route accepting `multipart/form-data`, running `requireApiSession()`, saving via `storage.saveMenuImage(...)`, returning `{ url, key }`.
- **[NEW] `src/app/api/uploads/[storeId]/[filename]/route.ts`**: Safe `GET` route validating `filename` regex (`/^[a-f0-9-]+\.webp$/`, preventing path traversal) and streaming with `Cache-Control: public, max-age=31536000, immutable`.

---

### M4.2 — Unified `Menu` Shell & `07. Daftar Menu` Table (~8–10h)

#### Files to Create / Modify
- **[NEW] `src/app/(protected)/menu/layout.tsx`**: Renders `MenuTopBar` (`Kelola Menu`, dynamic subtitle count, `+ Tambah ...` action slot, and `Daftar Menu | Kategori | Varian` sub-tabs using `usePathname()`).
- **[NEW] `src/app/api/menu-items/route.ts`** (`GET`, `POST`) & **`src/app/api/menu-items/[id]/route.ts`** (`PATCH`, `DELETE`):
  - Strictly scoped by `where: { id, storeId: session.storeId }`.
  - Validates payload with `zod` (`name`, `description?`, `priceIdr: int().min(0)`, `categoryId`, `variantGroupIds: string[]`, `imageUrl?`, `isActive`).
  - Updates `MenuItemVariantGroup` attachments atomically inside `prisma.$transaction`.
  - Calls `revalidatePath("/kasir")` and `revalidatePath("/menu")` on mutation.
- **[MODIFY] `src/app/(protected)/menu/page.tsx`** + **`src/components/menu/menu-catalog-workspace.tsx`**:
  - Matches `07. Menu — Daftar Menu`:
    - Toolbar: `SearchInput` (`Cari nama menu...`), category filter chips (`Semua`, dynamic categories), `Menampilkan X dari Y menu` count.
    - Structured table (`Menu`, `Kategori`, `Harga`, `Varian`, `Status`, `Aktif di Kasir`, `Ubah`):
      - Thumbnail (`44×44` image or category-tinted icon), title + description, category label, bold `#006A60` price, variant group count (`3 grup varian` / `Tanpa varian`), `Aktif` (`#DCFCE7`) / `Nonaktif` (`#FEE2E2`) badge, optimistic `<Switch>` calling `PATCH /api/menu-items/[id]`, and `44×44` edit pencil button opening `EditMenuDrawer`.

---

### M4.3 — `08. Menu — Ubah Menu` Slide-Over Drawer (~8–10h)

#### Files to Create
- **[NEW] `src/components/menu/edit-menu-drawer.tsx`**:
  - Built on M1's `<SlideOverDrawer width="460px">` supporting both `create` (`Tambah Menu`) and `edit` (`Ubah Menu`) modes:
    - **Header**: Title, subtitle (`Iced Oat Latte • Kopi`), `44×44` red delete button (edit mode only, with confirmation prompt) + `44×44` close button.
    - **Product Image Dropzone (`112px`)**: Click/drop file picker uploading to `POST /api/uploads/menu-image`, showing `Ketuk untuk tambah foto produk` when empty or live WebP preview with `Ubah` / `Hapus Foto` controls when populated.
    - **Fields**: `Nama Menu`, `Deskripsi Singkat (Opsional)`, `Harga Dasar` (`Rp` prefix, integer input), `Kategori` selectable chips, `Tautkan Varian` multi-select chips with `Kelola →` link to `/menu/varian`, and `Aktif di Layar Kasir` switch card.
    - **Footer**: `Batal` + `Simpan Menu` (loading state + toast confirmation).

---

### M4.4 — `09. Menu — Kategori & Ubah Kategori` (~8–10h)

#### Files to Create
- **[NEW] `src/app/api/categories/route.ts`** (`GET`, `POST`), **`src/app/api/categories/[id]/route.ts`** (`PATCH`, `DELETE`), & **`src/app/api/categories/reorder/route.ts`** (`PATCH`):
  - `reorder`: accepts `{ orderedIds: string[] }` and updates `sortOrder` (`1..N`) atomically inside `prisma.$transaction`.
  - `DELETE`: blocks deletion with clear `409 Conflict` Indonesian error if menu items are still assigned (`Kategori masih digunakan oleh X menu. Pindahkan menu terlebih dahulu.`).
- **[NEW] `src/app/(protected)/menu/kategori/page.tsx`** + **`src/components/menu/categories-workspace.tsx`**:
  - Matches `09. Menu — Kategori & Ubah Kategori`:
    - Search bar (`Cari kategori...`) + drag-to-reorder hint.
    - Sortable category cards (`@dnd-kit/sortable` drag handle + accessible up/down reorder fallback for touch), category-tinted icon, `{count} menu tertaut • Urutan #{n}`, `Urutan #{n}` pill, and `44×44` edit button.
    - `460px` `EditCategoryDrawer`: `Nama Kategori`, `Urutan Tampil`, icon/color tone selector, read-only `Menu dalam Kategori Ini ({n})` preview list, delete + `Batal` / `Simpan Kategori`.

---

### M4.5 — `10. Menu — Varian & Ubah Varian` (~10–12h)

#### Files to Create
- **[NEW] `src/app/api/variants/route.ts`** (`GET`, `POST`) & **`src/app/api/variants/[id]/route.ts`** (`PATCH`, `DELETE`):
  - Atomically upserts `VariantGroup` + nested `VariantOption[]` (syncing creates, updates, deletes, and `sortOrder`) inside `prisma.$transaction`.
  - Validates `CUSTOM` rule bounds (`minSelect >= 0`, `maxSelect === null || maxSelect >= minSelect`, at least 1 option required).
- **[NEW] `src/app/(protected)/menu/varian/page.tsx`** + **`src/components/menu/variants-workspace.tsx`**:
  - Matches `10. Menu — Varian & Ubah Varian`:
    - Search bar (`Cari grup varian...`), variant group cards displaying rule summary (`Wajib • 1 • 10 menu`) and option pills using M2's `formatVariantOptionLabel` (no `(+Rp 0)` on free pills!).
    - `460px` `EditVariantDrawer`:
      - `Nama Grup Varian` input.
      - Non-overlapping 2×2 `Aturan Pilihan` chip grid (`Opsional (0–1)`, `Wajib (1)`, `Banyak (0+)`, `Kustom`), revealing compact `Min Pilih` & `Maks Pilih` numeric fields when `Kustom` is selected.
      - `Opsi Varian ({n})` header + `+ Tambah Opsi` tonal pill, editable rows (`Nama Opsi`, `+Rp` delta input, `44×44` delete row button).
      - Delete group button (with warning showing how many menus use it) + `Batal` / `Simpan Varian`.

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` pass with 0 errors.
- [ ] API validation unit/integration tests verify tenant isolation (`storeId`), image MIME/size rejection, category delete guard when menus exist, and variant option atomic sync.

### Manual & Visual Verification
- [ ] Toggling `Aktif di Kasir` on `/menu` updates immediately and hides/shows the item on `/kasir`.
- [ ] Uploading a JPG/PNG product photo in `Ubah Menu` resizes to WebP, displays on both `/menu` and `/kasir`, and survives a page refresh.
- [ ] Reordering categories via drag-and-drop updates `Urutan #` immediately and changes chip order on `/kasir`.
- [ ] Creating/editing a variant group with free (`+Rp 0`) and paid (`+Rp 6.000`) options updates both `/menu/varian` pills (no `(+Rp 0)` on free pills) and `/kasir`'s `Pilih Varian` modal.
- [ ] Visually compare `07`–`10` at `1280×800` against [pos-web.figcraft](../pos-web.figcraft).
