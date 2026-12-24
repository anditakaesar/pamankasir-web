# M5b-4 — Mobile Web Menu Backoffice (`M10`–`M15`)

> **Parent Milestone:** [M5b-mobile-web.md](M5b-mobile-web.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page `4. Mobile Web (390×844)`, frames `M10`, `M11`, `M12`, `M13`, `M14`, `M15`  
> **Target Effort:** ~6–8h (maps original `M5b.6`)  
> **Prerequisite:** [M5b-1](M5b-1-foundation-shell.md)

---

## Objective

Restyle Menu, Categories, and Variants management views and their three editor drawers (`M11`, `M13`, `M15`) for phone viewports (`< md`), preserving optimistic toggles, touch-safe drag reordering, and desktop tables.

---

## Scope & Key Decisions

- **`M12` Categories mobile cards:** Keep Delete **inside `EditCategoryDrawer` (`M13`) only** (reuses existing guard/confirmation modal and prevents accidental taps). Hide `↑`/`↓` reorder buttons on mobile (`hidden md:inline-flex`). Use `dnd-kit` `TouchSensor` with an activation delay so vertical scrolling doesn't fight dragging.
- **Editor presentation on mobile:** `M11` (Menu) and `M15` (Variant) use `mobileVariant="fullscreen"`; `M13` (Category) uses `mobileVariant="sheet"`.

---

## Files to Create / Modify

- **[MODIFY] `src/components/menu/menu-page-header.tsx`**
  - Mobile padding `px-4 pt-4 md:px-6 md:pt-5`, compact `+ Tambah` pill slot styling.
  - Below `md`: full-width segmented control tabs (`bg-surface-tonal rounded-xl p-1`, active `bg-surface text-primary shadow-xs`).
  - From `md` up: existing underline tabs unchanged.
- **[MODIFY] `src/components/menu/menu-catalog-workspace.tsx`** (`M10`)
  - Existing table: `hidden md:block`.
  - New mobile card list (`md:hidden`): icon/thumbnail tile, name + `Aktif`/`Nonaktif` badge, `{price} • {n} varian`, optimistic `Switch`, round edit button; inactive cards dimmed (`opacity-75`).
  - Horizontally scrollable category chip bar on mobile (`scrollbar-none -mx-4 px-4`).
- **[MODIFY] `src/components/menu/categories-workspace.tsx`** (`M12`)
  - Configure `dnd-kit` sensors with `TouchSensor` (`activationConstraint: { delay: 200, tolerance: 6 }`) + `MouseSensor` (`distance: 6`) + `KeyboardSensor`.
  - Mobile drag hint: `Seret pegangan kiri untuk mengatur urutan tab di Kasir`.
  - Mobile cards: drag handle, tinted icon tile, `{n} menu • Urutan #{sortOrder}`, round edit button. Hide `↑`/`↓` buttons on mobile (`hidden md:inline-flex`). Delete remains inside `EditCategoryDrawer`.
- **[MODIFY] `src/components/menu/variants-workspace.tsx`** (`M14`)
  - Group cards with `Wajib (1) • {n} menu tertaut` (teal text when required), wrapping option pills (omit `(+Rp 0)` suffix), round edit button.
- **[MODIFY] `src/components/menu/edit-menu-drawer.tsx`** (`M11`)
  - `mobileVariant="fullscreen"`, move delete/trash icon to `headerActions` when editing, footer `Batal` + `Simpan …`, full-width dashed photo upload box on mobile.
- **[MODIFY] `src/components/menu/edit-category-drawer.tsx`** (`M13`)
  - `mobileVariant="sheet"`, existing fields and delete confirmation modal retained.
- **[MODIFY] `src/components/menu/edit-variant-drawer.tsx`** (`M15`)
  - `mobileVariant="fullscreen"`, trash in `headerActions` when editing, footer `Batal` + `Simpan …`, option price input `w-[96px] md:w-[120px]`.

---

## Verification Checklist

- [ ] `bun test && bun run typecheck && bun run lint && bun run format:check && bun run build` pass with 0 errors.
- [ ] At `390×844` and `360×800`:
  - `MenuPageHeader` segmented control switches cleanly between Daftar Menu / Kategori / Varian.
  - `M10` cards toggle `Aktif`/`Nonaktif` optimistically with no horizontal overflow.
  - `M11` & `M15` open fullscreen with `←` back arrow, trash in header, and sticky footer; `M13` opens as bottom sheet with Delete working inside it.
  - `M12` vertical scroll works normally; press-and-hold drag handle reorders categories smoothly and persists.
- [ ] Regression at `768×1024` and `1280×800`: underline tabs, catalog table, `↑`/`↓` buttons on Categories, and right-side drawers remain unchanged.
