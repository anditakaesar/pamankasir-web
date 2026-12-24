# M6-1 — `02b. Kasir — Tampilan Daftar` (Grid / List Toggle)

> **Parent Milestone:** [M6-list-view-whatsapp-i18n-legal.md](M6-list-view-whatsapp-i18n-legal.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `02b. Kasir — Tampilan Daftar`  
> **Next Chunk:** [M6-2-whatsapp-templates-share.md](M6-2-whatsapp-templates-share.md)

---

## Objective

Add a compact horizontal List View mode (`02b`) to `/kasir` across mobile, tablet, and desktop with a segmented `Grid | List` toggle persisted in `localStorage`.

---

## Scope

### In Scope

- Segmented `Grid | List` toggle button beside `SearchInput` in `src/components/pos/catalog-toolbar.tsx`, persisted under `localStorage` key `paman-kasir-view-mode`.
- New `src/components/pos/product-list-row.tsx` (`min-h-[72px]`): `48×48` category-tinted icon or product image, product name (`15px SemiBold`), bold teal price + `• {Kategori}` + optional `• Varian` subtitle, active `#F0FAF8` + `#006A60` 2px border when in cart, inline `44×44` `+` button (default) or `− qty +` stepper (selected).
- Update `src/components/pos/pos-register-workspace.tsx` to hydrate `viewMode` after mount (avoiding SSR hydration mismatch) and switch between `ProductCard` grid and `ProductListRow` vertical stack with identical click/variant handlers.

### Out of Scope

- WhatsApp template settings and share buttons (`M6-2`).
- i18n dictionary, `Bahasa & Legal` page, and EULA/AGPLv3 reader (`M6-3` / `M6-4`).

---

## Files to Create / Modify

- **[NEW] `src/components/pos/product-list-row.tsx`**
- **[MODIFY] `src/components/pos/catalog-toolbar.tsx`**
- **[MODIFY] `src/components/pos/pos-register-workspace.tsx`**

---

## Verification Checklist

- [ ] `bun test`, `bun run typecheck`, `bun run lint`, targeted `bunx prettier --check`, and `bun run build` pass with 0 errors.
- [ ] Grid ↔ List toggle renders cleanly across `390×844`, `768×1024`, and `1280×800`, persists across reload, and matches `02b` active border/stepper behavior.
