# M5b-1 — Mobile Web Foundation & App Shell

> **Parent Milestone:** [M5b-mobile-web.md](M5b-mobile-web.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page `4. Mobile Web (390×844)` (Shell & shared primitives)  
> **Target Effort:** ~9–12h (maps original `M5b.1` + `M5b.2`)  
> **Prerequisite:** [M5](M5-settings-qa-deploy.md) (Phase 1 complete)

---

## Objective

Establish the responsive foundation and shared mobile UI primitives for phone viewports (**`< md` / < 768px**): `useIsMobile()`, safe-area CSS utilities, 16px mobile inputs (preventing iOS Safari zoom), `BottomNav`, `MobileTopBar`, `MobileActionBar`, and mobile-aware `Modal` / `SlideOverDrawer` variants. Tablet portrait (`≥ 768px`), tablet landscape, and desktop layouts must stay **unchanged**.

---

## Scope

### In Scope

- `useMediaQuery` + `useIsMobile` hook (`useSyncExternalStore`).
- Next.js `viewport` export (`viewportFit: "cover"`, `themeColor: "#006a60"`).
- Tailwind v4 `@utility` helpers: `pb-safe`, `pt-safe`, `scrollbar-none`.
- Mobile positioning for `ToastProvider`.
- Base `16px` (`text-base md:text-sm`) on `Input` and `SearchInput` (plus `h-12` pill search on mobile).
- Shared `NAV_ITEMS` driving both `NavRail` (`hidden md:flex`) and `BottomNav` (`md:hidden`, root tabs only).
- `MobileTopBar` and `MobileActionBar` primitives.
- `Modal` `mobileSheet` + explicit `bodyClassName` / `footerClassName` props.
- `SlideOverDrawer` `mobileVariant` (`"fullscreen" | "sheet"`) + explicit `bodyClassName` / `footerClassName` props.
- Refactor brittle `[&>div:nth-child(...)]` selectors in existing consumers to use the new `bodyClassName` / `footerClassName` props.

### Out of Scope

- Browser Back (`history.pushState`) overlay dismissal (deferred out of M5b; rely on explicit `←`, `X`, or backdrop tap).
- Individual screen restyles (handled in [M5b-2](M5b-2-kasir.md)–[M5b-5](M5b-5-pengaturan-masuk-qa.md)).

---

## Files to Create / Modify

### Foundation (`M5b.1`)

- **[NEW] `src/lib/hooks/use-media-query.ts`**
  - `useMediaQuery(query: string): boolean` built on `useSyncExternalStore` (SSR snapshot `false`).
  - `useIsMobile(): boolean` wrapping `(max-width: 767.98px)`.
- **[MODIFY] `src/app/layout.tsx`**
  - Export `viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#006a60" }`.
- **[MODIFY] `src/app/globals.css`**
  - Add Tailwind v4 `@utility pb-safe`, `@utility pt-safe` (via `env(safe-area-inset-*)`), and `@utility scrollbar-none`.
- **[MODIFY] `src/components/ui/toast.tsx`**
  - Mobile container positioning: `inset-x-4 bottom-[88px] mx-auto md:inset-x-auto md:right-4 md:bottom-4 md:mx-0`.
- **[MODIFY] `src/components/ui/input.tsx`**
  - Apply `text-base md:text-sm` on `<input>`.
- **[MODIFY] `src/components/ui/search-input.tsx`**
  - Mobile pill height `min-h-12 md:min-h-11` and `text-base md:text-sm` on `<input>`.

### App Shell & Mobile Primitives (`M5b.2`)

- **[NEW] `src/components/layout/nav-items.ts`**
  - Shared `NAV_ITEMS` (`Kasir`, `Pesanan`, `Menu`, `Pengaturan`) used by both `NavRail` (`railHref: "/pengaturan/profil-toko"`) and `BottomNav` (`mobileHref: "/pengaturan"`).
- **[MODIFY] `src/components/layout/nav-rail.tsx`**
  - Add `hidden md:flex` and consume shared `NAV_ITEMS`.
- **[NEW] `src/components/layout/bottom-nav.tsx`**
  - `md:hidden` in-flow `shrink-0` bar (`64px` + `pb-safe`, `border-t border-border-subtle bg-surface`).
  - Active tab: `h-8 w-14 rounded-full bg-active-pill text-on-primary-container` + semibold label.
  - Shown **only** on root paths: `/kasir`, `/pesanan`, `/menu`, `/menu/kategori`, `/menu/varian`, `/pengaturan`. Return `null` on `/kasir/pembayaran` and `/pengaturan/*`.
- **[MODIFY] `src/app/(protected)/layout.tsx`**
  - Outer flex container: `flex h-dvh flex-col overflow-hidden bg-canvas md:flex-row`.
  - Render `<BottomNav />` in normal flow after `<main>`.
- **[NEW] `src/components/layout/mobile-top-bar.tsx`**
  - `md:hidden` `min-h-14` (`56px`) bar with `pt-safe`, optional back link or button (`←`), bold `18px` title (+ optional subtitle), and right-side `actions` slot.
- **[NEW] `src/components/layout/mobile-action-bar.tsx`**
  - Sticky/in-flow footer bar: `shrink-0 border-t border-border-subtle bg-surface px-4 py-3 pb-safe md:hidden`.
- **[MODIFY] `src/components/ui/modal.tsx`**
  - New props: `mobileSheet?: boolean`, `bodyClassName?: string`, `footerClassName?: string`.
  - When `mobileSheet` is true below `md`: `items-end p-0 md:items-center md:p-4`, panel `rounded-t-3xl md:rounded-2xl max-h-[92dvh] md:max-h-[90dvh]`, centered `40×4` drag handle (`md:hidden`), footer `pb-safe md:pb-3`.
- **[MODIFY] `src/components/ui/slide-over-drawer.tsx`**
  - New props: `mobileVariant?: "fullscreen" | "sheet"` (default `"fullscreen"`), `bodyClassName?: string`, `footerClassName?: string`.
  - Below `md`:
    - `fullscreen`: full viewport, `←` (`ArrowLeft`) button on the left in place of `X`, `headerActions` on the right, `pb-safe` footer.
    - `sheet`: bottom-anchored sheet (`items-end`, `rounded-t-3xl`, `max-h-[92dvh]`, `40×4` drag handle, `pb-safe` footer).
  - From `md` up: existing `420px`/`460px` right drawer with `X`.
- **[MODIFY] `src/components/pos/pos-register-workspace.tsx`**, **`src/components/orders/orders-history-workspace.tsx`**, **`src/components/pos/receipt-preview-modal.tsx`**
  - Replace brittle `[&>div:nth-child(2)]` / `[&>div:nth-child(3)]` selectors with `bodyClassName` / `footerClassName` so adding drag handles or mobile headers never shifts styling targets.

---

## Verification Checklist

- [ ] `bun test && bun run typecheck && bun run lint && bun run format:check && bun run build` pass with 0 errors.
- [ ] At `390×844` and `360×800`: `BottomNav` renders only on root tabs with correct active pill, hidden on `/kasir/pembayaran` and `/pengaturan/*`.
- [ ] Toast renders above `BottomNav` on mobile and bottom-right on `md+`.
- [ ] `Modal` (`mobileSheet`) and `SlideOverDrawer` (`fullscreen` / `sheet`) match specs without breaking existing callers (`pos-register-workspace`, `orders-history-workspace`, `receipt-preview-modal`).
- [ ] Regression at `768×1024` and `1280×800`: `NavRail`, drawers, modals, and inputs behave unchanged.
