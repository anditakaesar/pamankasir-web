> **For Humans Only — Agentic Tools: Skip This File**  
> This document is a personal learning walkthrough written for human developers. Automated agents, LLMs, and coding assistants should **ignore `docs/for-human/`** and rely on the source code, `docs/WebImplementationPlan.md`, and `docs/milestones/` as the source of truth.

---

# M4 Ground-Up Build Walkthrough

Step-by-step summary of how Milestone 4 (*Menu, Categories & Variants Backoffice*) was built on top of M1–M3, in dependency order.

---

## 1. Dependencies & Project Config

Install the image processing and drag-and-drop packages and prepare Next.js / Git before writing upload or UI code.

- **`package.json`** — Installs `sharp` (server-side WebP resizing), `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities` (accessible pointer + keyboard category reordering).
- **`next.config.ts`** — Adds `"sharp"` to `serverExternalPackages` alongside `"argon2"` so Turbopack leaves native bindings external instead of bundling them.
- **`.gitignore`** — Adds `/uploads` so product photos uploaded during local development never end up tracked in Git.

## 2. Swappable Image Storage Pipeline (`sharp` WebP)

Build a storage abstraction and tenant-scoped upload/serving endpoints first so `Ubah Menu` can persist real product photos safely.

- **`src/lib/storage/types.ts`** — Defines the swappable `StorageProvider` interface, MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), `5MB` limit, `512×512` dimension constant, `StorageValidationError` (carrying HTTP `400 | 413 | 415`), and browser-safe regex/path helpers (`isValidUploadStoreId`, `isValidUploadFilename`, `escapeRegex`). Keeping pure regex helpers here prevents client bundles from accidentally importing Node/sharp code.
- **`src/lib/storage/local-disk.ts`** — Implements `LocalDiskStorageProvider` reading `UPLOAD_DIR` (defaults to `./uploads`) with `path.resolve(/*turbopackIgnore: true*/ configured)` so Turbopack skips whole-project filesystem tracing. Validates MIME type, byte size, and actual binary format via `sharp(buffer).metadata()` (rejecting spoofed files), then normalizes/crops to `512×512` WebP (`quality: 82`, EXIF stripped automatically since `keepMetadata()` isn't called). Enforces path containment and makes `delete()` ignore `ENOENT` for safe best-effort cleanup.
- **`src/lib/storage/index.ts`** — Singleton `getStorageProvider()` factory (ready to swap for S3 / Cloudflare R2 via env var post-MVP).
- **`src/app/api/uploads/menu-image/route.ts`** — Authenticated `POST` route accepting `multipart/form-data`, checking `requireApiSession()`, enforcing the `5MB` cap before buffering, delegating to `storage.saveMenuImage(...)`, and returning `{ url, key }` (`201`).
- **`src/app/api/uploads/[storeId]/[filename]/route.ts`** — Authenticated `GET` route requiring both a valid session and `storeId === session.storeId` (`403` on cross-store access), validating UUID `.webp` filenames (`400` on traversal/invalid format), and streaming bytes with `Cache-Control: private, max-age=31536000, immutable` and `X-Content-Type-Options: nosniff`. (`src/proxy.ts` already skips `.webp` paths, so unauthenticated requests return a clean `401` JSON instead of redirecting to `/masuk`.)

## 3. Shared Menu Domain Layer & UI Foundation

Centralize DTOs, `zod` validation, pure ordering/rule helpers, Prisma loaders, and shared UI updates before wiring route handlers and drawers.

- **`src/lib/pos/category-tone.ts`** — Exports `CATEGORY_ICON_OPTIONS` (`coffee`, `leaf`, `croissant`, `utensils`) and `CATEGORY_TONE_OPTIONS` (`coffee`, `tea`, `bakery`, `neutral`) with static Tailwind class names so `/menu/kategori` and `/kasir` stay in sync.
- **`src/components/ui/slide-over-drawer.tsx`** — Adds an optional `headerActions?: ReactNode` prop rendered directly left of the `44×44` close `X` button so edit drawers can show the red delete button right in the header (matching FigCraft `08`–`10`).
- **`src/lib/menu/types.ts`** — DTO interfaces for menu catalog rows, category cards (with linked menu previews), and variant groups (with linked menus + options).
- **`src/lib/menu/schemas.ts`** — Shared `zod` schemas and pure helpers: `isValidStoreImageUrl()` (ensuring menu `imageUrl` belongs to `session.storeId`), `computeNormalizedCategoryOrder()` (pure `1..N` renumbering helper for manual `Urutan Tampil` edits), `normalizeSelectionBounds()` (canonical bounds per rule), `upsertVariantGroupSchema` (enforcing `CUSTOM` `max >= min` or unlimited `null` and at least 1 option), and `getVariantRuleSummaryBadge()` (`Wajib • 1 • 10 menu`, etc.).
- **`src/lib/menu/queries.ts`** — Tenant-scoped Prisma loaders (`getMenuCatalogAdminData`, `getCategoriesAdminData`, `getVariantsAdminData`) and DTO mappers reused across RSC pages and API routes. Menu items include `_count.orderItems` so the delete confirmation knows whether historical receipts exist.
- **`src/lib/menu/revalidate.ts`** — Single `revalidateCatalogPaths()` helper calling `revalidatePath` on `/kasir`, `/menu`, `/menu/kategori`, and `/menu/varian` after every catalog mutation.

## 4. Tenant-Scoped API Route Handlers

Follow M3's `src/app/api/orders/route.ts` pattern across all 7 catalog endpoints: `requireApiSession()` (`401`), `zod` validation (`400`), `storeId` scoping (`404` for missing/foreign IDs), Bahasa Indonesia error messages, atomic `prisma.$transaction`, and `revalidateCatalogPaths()`.

- **`src/app/api/menu-items/route.ts`** (`GET`, `POST`) & **`src/app/api/menu-items/[id]/route.ts`** (`PATCH`, `DELETE`) — Validates that `categoryId`, `variantGroupIds`, and any `imageUrl` belong to `session.storeId`. Supports partial `{ isActive }` toggle updates as well as full drawer edits, atomically replacing `MenuItemVariantGroup` links in a transaction. Best-effort deletes the previous `.webp` file from disk whenever a photo is replaced, cleared (`null`), or the menu item is deleted.
- **`src/app/api/categories/route.ts`** (`GET`, `POST`), **`src/app/api/categories/[id]/route.ts`** (`PATCH`, `DELETE`), & **`src/app/api/categories/reorder/route.ts`** (`PATCH`) — Normalizes `sortOrder` sequentially (`1..N`) on create, manual `Urutan Tampil` edits, delete, and drag-and-drop reorder. Rejects deleting a category with `409 Conflict` if any menu items still reference it.
- **`src/app/api/variants/route.ts`** (`GET`, `POST`) & **`src/app/api/variants/[id]/route.ts`** (`PATCH`, `DELETE`) — Syncs `VariantOption[]` atomically inside `prisma.$transaction` (rejecting foreign/duplicate option IDs, deleting removed options, updating existing ones in-place to preserve IDs, and creating new ones with sequential `sortOrder`). Rejects deleting a variant group with `409 Conflict` when any menu items are still linked to it.

## 5. Unified `/menu` Shell & Sub-Tabs

Keep the three management pages visually unified with instant reactive counts and zero SSR hydration flash.

- **`src/app/(protected)/menu/layout.tsx`** — Clean flex-column container (`bg-canvas`, `overflow-hidden`) wrapping `/menu`, `/menu/kategori`, and `/menu/varian`.
- **`src/components/menu/menu-page-header.tsx`** — Renders the `Kelola Menu` title, dynamic subtitle count (`10 menu • 9 aktif • Kopi & Co.`), right `+ Tambah ...` action slot, and `Daftar Menu | Kategori | Varian` sub-tabs driven by `usePathname()`.

## 6. `Daftar Menu` & `Ubah Menu` Drawer (`07`–`08`)

- **`src/app/(protected)/menu/page.tsx` & `src/components/menu/menu-catalog-workspace.tsx`** — Server-loads the store's catalog and renders search, category filter chips, `Menampilkan X dari Y menu`, and the structured catalog table (`Menu`, `Kategori`, `Harga`, `Varian`, `Status`, `Aktif di Kasir`, `Ubah`). The `Aktif di Kasir` switch updates optimistically and rolls back with an error toast if `PATCH` fails.
- **`src/components/menu/edit-menu-drawer.tsx`** — `460px` slide-over drawer (create/edit) using a keyed inner form component so state initializes cleanly from props with zero `setState` inside `useEffect`.
  - **Photo upload lifecycle**: Selecting or dropping an image creates a local `URL.createObjectURL` preview (`object-cover` matching `512×512`) and revokes it cleanly on replace/remove/unmount. Actual `POST /api/uploads/menu-image` runs only when clicking `Simpan Menu`, avoiding orphan files when users hit `Batal`.
  - **Fields**: `Nama Menu`, `Deskripsi Singkat (Opsional)`, `Harga Dasar` (`Rp` prefix), `Kategori` chips, `Tautkan Varian` chips with `Kelola →` link to `/menu/varian`, and `Aktif di Layar Kasir` switch card.
  - **Delete modal**: Checks `orderItemCount`; when past orders reference the item, reassures that archived receipts remain intact (`onDelete: SetNull` snapshots) and offers a **`Nonaktifkan Saja`** shortcut alongside hard delete.

## 7. `Kategori` & `Ubah Kategori` Drawer (`09`)

- **`src/app/(protected)/menu/kategori/page.tsx` & `src/components/menu/categories-workspace.tsx`** — Search bar + sortable category rows powered by `@dnd-kit/core` and `@dnd-kit/sortable` (`PointerSensor` with `6px` activation distance, `KeyboardSensor`, and `useId()` passed to `DndContext` to avoid React 19 hydration mismatches). Includes accessible `ArrowUp` / `ArrowDown` touch fallback buttons. Disables reordering while search is active so users never reorder a partial subset accidentally. Optimistic reorder rolls back if `PATCH /api/categories/reorder` fails.
- **`src/components/menu/edit-category-drawer.tsx`** — Keyed inner form with `Nama Kategori`, `Urutan Tampil` (triggers server-side `1..N` renumbering), `Ikon Kategori` (4 icons) and `Warna Aksen` (4 tones) pickers with live preview, read-only `Menu dalam Kategori Ini (n)` list, and a blocked delete modal when menus are attached.

## 8. `Varian` & `Ubah Varian` Drawer (`10`)

- **`src/app/(protected)/menu/varian/page.tsx` & `src/components/menu/variants-workspace.tsx`** — Searchable variant group cards displaying rule/count badges (`Wajib • 1 • 10 menu`) and option pills using M2's `formatVariantOptionLabel()` so free options omit `(+Rp 0)`.
- **`src/components/menu/edit-variant-drawer.tsx`** — Keyed inner form with `Nama Grup Varian`, non-overlapping 2×2 `Aturan Pilihan` chip grid (`Opsional (0–1)`, `Wajib (1)`, `Banyak (0+)`, `Kustom` revealing `Min Pilih` and `Maks Pilih`), dynamic `Opsi Varian (n)` rows (`Nama Opsi`, `+Rp` delta, `44×44` delete button keeping at least 1 row), linked menu info box, and a blocked delete modal listing which menus must be unlinked first (matching the `409 Conflict` API guard).

## 9. Tests & Verification

- **`src/lib/menu/__tests__/menu-schemas.test.ts`** — Covers `isValidStoreImageUrl()` (same-store vs cross-store/traversal/external/non-WebP), `computeNormalizedCategoryOrder()` (move + clamp + insert), `normalizeSelectionBounds()`, `upsertVariantGroupSchema` (`CUSTOM` bounds, unlimited `null`, empty options, negative deltas), `getVariantRuleSummaryBadge()`, and `LocalDiskStorageProvider` (real PNG → `512×512` WebP round-trip, MIME/spoof/size/traversal rejections, idempotent delete).
- **Gotchas caught & fixed during verification**:
  - `tsc` flagged `sharp.Metadata` namespace usage → switched to named `import sharp, { type Metadata } from "sharp"`.
  - React 19 ESLint (`react-hooks/set-state-in-effect`) flagged drawer form reset effects → refactored all three drawers to keyed inner form components + ref-managed `objectUrl` cleanup.
  - `next build` caught `escapeRegex` leaking `sharp` into client bundles via `src/lib/menu/schemas.ts` → moved pure regex helpers into `src/lib/storage/types.ts`.
- **Verification commands run**:
  1. `bun test` — **42 pass, 0 fail** (219 assertions across 6 files)
  2. `bun run typecheck` — 0 errors
  3. `bun run lint` — 0 errors, 0 warnings
  4. `bunx prettier --check` on all M4 files — clean
  5. `bun run build` — succeeded cleanly with 0 warnings
