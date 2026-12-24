# Audit Report — Implementation, Disparity, Bugs & Security

- **Date:** 2026-12-24
- **Baseline:** `main` (post-`M5b` Mobile Web, version `v0.1.0`)
- **Scope:** Auth, `proxy.ts`, storage, all API routes, Prisma schema/migrations/seed, POS/menu/settings domain libraries, all UI components and App Router pages, and production deployment configs (`Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`, `docs/deployment.md`).
- **Critical findings:** **0** (no unauthenticated data exposure, SQL injection, cross-tenant `storeId` IDOR, XSS, path traversal, or SVG/HTML upload bypass).

## Summary

| Severity | Count | Focus                                                                                                                                                                                                                                                                                           |
| -------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | 7     | RBAC, login rate limiting/DoS, upload/Sharp limits, `INT4` overflow, SSR hydration, cart variant loss, idempotency key rotation                                                                                                                                                                 |
| Medium   | 18    | TOCTOU/Prisma errors, JWT revocation, CSRF `Origin`, orphan/shared uploads, `CartProvider` overwrite, `Escape` stacking, `seed.ts`, `CUSTOM` variants, security headers, Docker `migrate`, cache revalidation, FK indexes, receipt formatting, mobile UX/form caps, modal a11y, label disparity |
| Low      | 13    | Timing side-channel, defense-in-depth redirects, cursor tenant scoping, empty query params, stale load-more errors, responsive/UI polish, legacy code                                                                                                                                           |

---

## High Severity

- [ ] **1. No RBAC (`OWNER` vs `CASHIER`) enforcement on any API route**
  - **Locations:** [auth-guard.ts](../src/lib/auth-guard.ts#L5-L26), [schema.prisma](../prisma/schema.prisma#L12-L15), all handlers under `src/app/api/`.
  - **Issue:** `UserRole` (`OWNER`, `CASHIER`) is modeled in Prisma and exposed via `session.role`, but `role` is never checked anywhere in `src/`. Any authenticated `CASHIER` can alter/delete menu items (e.g., price `0`), disable/delete tax and service charges, change the store profile, upload images, or submit a 100%-discounted `PAID` order for Rp 0.
  - **Fix:** Add `requireRole(allowedRoles: UserRole[])` in `src/lib/auth-guard.ts` returning `403`. Restrict catalog, charges, store profile, and image upload mutations to `OWNER`; define discount caps/role rules on `POST /api/orders`.

- [ ] **2. No login rate limiting, lockout, or password length cap**
  - **Locations:** [auth.ts](../src/lib/auth.ts#L10-L68), [auth-actions.ts](../src/lib/actions/auth-actions.ts#L13-L60), [nextauth route](../src/app/api/auth/%5B...nextauth%5D/route.ts#L1-L3).
  - **Issue:** Neither `loginAction` nor `POST /api/auth/callback/credentials` enforces IP/email rate limiting, backoff, lockout, or failed-attempt logging. `password: z.string().min(1)` has no `.max()` bound before Argon2id hashing (CPU/memory DoS).
  - **Fix:** Add `.max(128)` to `password` in both schemas and enforce IP + `(ip, email)` rate limiting, progressive backoff, and failed-attempt logging.

- [ ] **3. Unbounded multipart upload buffering & permissive Sharp decompression limits**
  - **Locations:** [menu-image/route.ts](../src/app/api/uploads/menu-image/route.ts#L20-L36), [local-disk.ts](../src/lib/storage/local-disk.ts#L96-L133), [Caddyfile](../Caddyfile#L1-L4).
  - **Issue:** `await request.formData()` buffers the full multipart body in memory before checking `MAX_MENU_IMAGE_BYTES`. Sharp uses default `~268 MP` `limitInputPixels` (>1 GB decoded RAM) without restricting `pages` (animated PNG/WebP bombs). No proxy body size cap, upload rate limit, or per-store disk quota exists.
  - **Fix:** Add `request_body { max_size 6MB }` in `Caddyfile`, pre-check `Content-Length`, pass `{ limitInputPixels: 25_000_000, failOn: "error", animated: false, pages: 1, sequentialRead: true }` to Sharp, validate dimensions/pages, and add upload rate limiting/quotas.

- [ ] **4. PostgreSQL `INT4` overflow on order money fields (HTTP 500 on checkout)**
  - **Locations:** [order-schemas.ts](../src/lib/pos/order-schemas.ts#L15-L21), [pricing.ts](../src/lib/pos/pricing.ts#L13-L92), [orders/route.ts](../src/app/api/orders/route.ts#L260-L350), [schema.prisma](../prisma/schema.prisma#L164-L287).
  - **Issue:** `discountIdr`, `cashReceivedIdr`, `expectedGrandTotalIdr`, and `openChargeAmounts` values have no `.max()` (and `openChargeAmounts` has no max key count). Even valid catalog bounds (`MAX_PRICE_IDR = 100_000_000` × `qty = 999` = `99.9B`) exceed PostgreSQL `INTEGER` max (`2,147,483,647`), returning `500`. `discountIdr` is only clamped to `subtotalIdr`, permitting Rp 0 `PAID` orders.
  - **Fix:** Enforce `.max(2_147_483_647)` in Zod and guard computed totals (or migrate money columns to `BigInt`), cap `openChargeAmounts` key count (e.g., `<= 50`), and enforce discount policy.

- [ ] **5. SSR hydration mismatch in `PrinterBrowserWorkspace`**
  - **Locations:** [printer-browser-workspace.tsx](../src/components/settings/printer-browser-workspace.tsx#L231-L238).
  - **Issue:** `{typeof document !== "undefined" ? createPortal(..., document.body) : null}` renders `null` on the server and a portal during the client's initial hydration pass.
  - **Fix:** Gate the portal behind a hydration-safe mounted flag using `useSyncExternalStore(() => () => {}, () => true, () => false)`.

- [ ] **6. Editing a deactivated/deleted cart item silently strips its variants**
  - **Locations:** [pos-register-workspace.tsx](../src/components/pos/pos-register-workspace.tsx#L115-L137).
  - **Issue:** When `liveItem` is missing from `data.menuItems`, `handleEditTicketLine` constructs a `fallbackItem` with `variantGroups: []`. Saving in `VariantPickerModal` silently discards `selectedOptions` and alters line price/summary.
  - **Fix:** Block variant editing with a clear toast (or offer direct cart removal) when `!liveItem`.

- [ ] **7. Checkout rotates `idempotencyKeyRef` on `5xx` errors**
  - **Locations:** [payment-checkout-workspace.tsx](../src/components/pos/payment-checkout-workspace.tsx#L217-L226).
  - **Issue:** Any `!response.ok` response—including `500/502/503/504` where the DB transaction may already have committed—clears `idempotencyKeyRef.current = null`. Retrying generates a new UUID and can create duplicate orders.
  - **Fix:** Clear `idempotencyKeyRef.current` only on definite `4xx` responses; keep it for `5xx` and network errors.

---

## Medium Severity

- [ ] **8. TOCTOU race conditions & unhandled Prisma errors (`P2002`/`P2003`/`P2025`) in CRUD routes**
  - **Locations:** [categories/[id]/route.ts](../src/app/api/categories/%5Bid%5D/route.ts#L24-L170), [categories/reorder/route.ts](../src/app/api/categories/reorder/route.ts#L39-L73), [charges/[id]/route.ts](../src/app/api/charges/%5Bid%5D/route.ts#L25-L153), [variants/[id]/route.ts](../src/app/api/variants/%5Bid%5D/route.ts#L27-L184), [menu-items/route.ts](../src/app/api/menu-items/route.ts#L74-L125), [menu-items/[id]/route.ts](../src/app/api/menu-items/%5Bid%5D/route.ts#L29-L189), [store/profile/route.ts](../src/app/api/store/profile/route.ts#L52-L65), [orders/route.ts](../src/app/api/orders/route.ts#L360-L380).
  - **Issue:** Existence, `_count`, and FK checks run outside `$transaction`. Concurrent edits/deletes can cause unhandled `500`s, lost updates, duplicate category `sortOrder`, or silent `SetNull`/`Cascade` instead of `409 Conflict`. `POST /api/orders` also throws `500` if `lastOrderSeq` drifts and collides on `orderNumber`.
  - **Fix:** Move checks inside `$transaction` (or use conditional `updateMany`/`deleteMany` checking `count`) and map `P2025 → 404`, `P2003/P2002 → 409`.

- [ ] **9. Unrevocable 30-day JWT sessions & `rememberMe` default**
  - **Locations:** [auth.config.ts](../src/lib/auth.config.ts#L10-L34), [login-form.tsx](../src/components/auth/login-form.tsx#L82).
  - **Issue:** `jwt` callback never re-checks DB user existence, role, or `storeId`. Cookies keep a 30-day `maxAge` even when `rememberMe` is `false` (only `token.expiresAt` invalidates server-side after 12h).
  - **Fix:** Re-verify user state (or check a `tokenVersion` / `passwordChangedAt` column) in `jwt`, consider unchecking `rememberMe` by default, or switch to database sessions if immediate revocation is required.

- [ ] **10. No CSRF `Origin` validation on mutating API routes**
  - **Locations:** All `POST`/`PATCH`/`DELETE` handlers under `src/app/api/**` (especially `POST /api/uploads/menu-image`, which accepts `multipart/form-data`).
  - **Issue:** Relies solely on `SameSite=Lax`, which still sends cookies across ports on the same LAN host/IP and across sibling subdomains.
  - **Fix:** Add a shared `verifySameOrigin(request)` helper checking `Origin` / `Sec-Fetch-Site` on mutating API routes.

- [ ] **11. Orphaned uploads & shared-image deletion bug**
  - **Locations:** [edit-menu-drawer.tsx](../src/components/menu/edit-menu-drawer.tsx#L173-L230), [menu-items/route.ts](../src/app/api/menu-items/route.ts#L65-L70), [menu-items/[id]/route.ts](../src/app/api/menu-items/%5Bid%5D/route.ts#L145-L197).
  - **Issue:** When menu save fails after upload succeeds, `pendingFile` stays set so every retry uploads another WebP. Assigning Item A's `imageUrl` to Item B then deleting/replacing Item B deletes the file still referenced by Item A.
  - **Fix:** Update `existingImageUrl` and clear `pendingFile` right after upload succeeds (and validate `priceIdr <= MAX_PRICE_IDR` before uploading). Verify `prisma.menuItem.count({ where: { storeId, imageUrl } }) === 0` before calling `storage.delete`.

- [ ] **12. `CartProvider` cross-store `sessionStorage` overwrite on `storeId` change**
  - **Locations:** [cart-provider.tsx](../src/components/pos/cart-provider.tsx#L422-L446), [kasir/layout.tsx](<../src/app/(protected)/kasir/layout.tsx#L14>).
  - **Issue:** If `storageKey` changes without remount, the persistence effect runs with the _old_ store's state and _new_ `storageKey` before `HYDRATE` commits.
  - **Fix:** Add `key={session.storeId}` to `<CartProvider>` or track `hydratedKeyRef.current === storageKey`.

- [ ] **13. Stacked `Modal` + `SlideOverDrawer` both close on `Escape`**
  - **Locations:** [modal.tsx](../src/components/ui/modal.tsx#L37-L52), [slide-over-drawer.tsx](../src/components/ui/slide-over-drawer.tsx#L44-L59).
  - **Issue:** Independent global `keydown` listeners cause pressing `Escape` inside a confirmation modal to close the underlying drawer/sheet as well, discarding unsaved edits.
  - **Fix:** Maintain a small open-overlay stack so `Escape` closes only the topmost dialog, and ref-count body scroll locking.

- [ ] **14. `prisma/seed.ts` hazards**
  - **Locations:** [seed.ts](../prisma/seed.ts#L33-L99).
  - **Issue:**
    - `store.upsert` unconditionally resets `lastOrderSeq: 18` on `update`, breaking subsequent checkouts (`P2002` / HTTP `500`) if orders `>= #ORD-019` exist.
    - Silently falls back to `kasir@kopidanco.id` / `"kopidanco123"` outside `NODE_ENV === "production"`, with no min-length check on `SEED_OWNER_PASSWORD`.
    - `user.upsert` can reassign/promote an existing user from another store to `OWNER` on `seed-store-kopi-co`.
  - **Fix:** Omit `lastOrderSeq` from `update`; strictly gate fallback credentials to explicit dev opt-in and enforce min password length; refuse to mutate `storeId`/`role` on an existing user from another store.

- [ ] **15. `CUSTOM` variant groups allow `minSelect > options.length`**
  - **Locations:** [menu/schemas.ts](../src/lib/menu/schemas.ts#L214-L226).
  - **Issue:** Linked menu items become permanently un-orderable because `validateGroupSelection` rejects `uniqueCount < min`.
  - **Fix:** Add a `superRefine` check rejecting `selectionRule === "CUSTOM" && minSelect > options.length`.

- [ ] **16. Missing HTTP security headers in `Caddyfile` / `next.config.ts`**
  - **Locations:** [Caddyfile](../Caddyfile#L1-L4), [next.config.ts](../next.config.ts#L16-L32).
  - **Issue:** No `X-Content-Type-Options`, `X-Frame-Options` / `frame-ancestors`, `Referrer-Policy`, or `Strict-Transport-Security` headers configured.
  - **Fix:** Add baseline security headers in `Caddyfile` (and/or `next.config.ts` `headers()`).

- [ ] **17. `Dockerfile` `migrate` stage & `docs/deployment.md` seed fragility**
  - **Locations:** [Dockerfile](../Dockerfile#L18-L26), [deployment.md](../docs/deployment.md#L44-L48), [seed.ts](../prisma/seed.ts#L1-L13).
  - **Issue:** `migrate` copies `node_modules` from `deps` without running `prisma generate` after `COPY prisma ./prisma`, relying on `postinstall` behavior.
  - **Fix:** Run `bunx prisma generate` explicitly in the `migrate` stage.

- [ ] **18. Charges mutations don't revalidate `/kasir` layout or `/pengaturan`**
  - **Locations:** [charges/route.ts](../src/app/api/charges/route.ts#L87), [charges/[id]/route.ts](../src/app/api/charges/%5Bid%5D/route.ts#L106-L155).
  - **Issue:** `getPosCharges()` runs in `kasir/layout.tsx`, so default `"page"`-scoped `revalidatePath("/kasir")` can serve stale charges.
  - **Fix:** Use `revalidatePath("/kasir", "layout")` and add `revalidatePath("/pengaturan")`.

- [ ] **19. Missing FK indexes on `OrderItem.menuItemId` and `OrderCharge.chargeId`**
  - **Locations:** [schema.prisma](../prisma/schema.prisma#L264-L292).
  - **Issue:** Causes sequential scans on catalog `_count` queries and deletes as order history grows.
  - **Fix:** Add `@@index([menuItemId])` on `OrderItem` and `@@index([chargeId])` on `OrderCharge` in a migration.

- [ ] **20. Receipt formatter surrogate-pair splitting & unstripped control characters**
  - **Locations:** [receipt-formatter.ts](../src/lib/pos/receipt-formatter.ts#L82-L301).
  - **Issue:** `.length`/`.slice()` can split non-BMP emoji into lone surrogates; control chars (including ESC `\x1b` / GS `\x1d`) aren't stripped (safe for HTML output today, latent hazard for planned raw ESC/POS Bluetooth/USB printing).
  - **Fix:** Strip control chars, normalize whitespace on all fields, and measure/slice by code points or grapheme clusters.

- [ ] **21. Mobile dead-end & missing padding on Phase 2 settings stubs**
  - **Locations:** [pengaturan/layout.tsx](<../src/app/(protected)/pengaturan/layout.tsx#L21>), [whatsapp/page.tsx](<../src/app/(protected)/pengaturan/whatsapp/page.tsx#L3-L24>), [bahasa-legal/page.tsx](<../src/app/(protected)/pengaturan/bahasa-legal/page.tsx#L3-L24>).
  - **Issue:** Direct mobile visitors get zero padding, no `MobileTopBar` back link, and no `BottomNav`.
  - **Fix:** Add `<MobileTopBar backHref="/pengaturan" ... />` and `px-4 py-4 md:p-0` (or redirect `< md` to `/pengaturan` until M6).

- [ ] **22. `OrderTicketPanel` can crush item list height to `0px` on short viewports**
  - **Locations:** [order-ticket-panel.tsx](../src/components/pos/order-ticket-panel.tsx#L466-L569).
  - **Issue:** On desktop/tablet panel layout, both header and footer are `shrink-0`; many charge chips or short heights squeeze out the `flex-1` item list.
  - **Fix:** Constrain the charge chips area with `max-h` + scroll or make the outer panel scrollable with a sticky bottom CTA.

- [ ] **23. Missing client `maxLength` & upper-bound checks (+ `formatIntegerInput` overflow)**
  - **Locations:** [order-ticket-panel.tsx](../src/components/pos/order-ticket-panel.tsx#L160-L185), [variant-picker-modal.tsx](../src/components/pos/variant-picker-modal.tsx#L254-L261), [menu/schemas.ts](../src/lib/menu/schemas.ts#L263-L267), [edit-menu-drawer.tsx](../src/components/menu/edit-menu-drawer.tsx#L156-L168), [edit-category-drawer.tsx](../src/components/menu/edit-category-drawer.tsx#L82), [edit-variant-drawer.tsx](../src/components/menu/edit-variant-drawer.tsx#L156-L175).
  - **Issue:** POS inputs lack `maxLength` matching Zod (`120`/`500`/`240`). `formatIntegerInput` lacks a digit/value cap (`1e+21`), and menu/category/variant drawers skip client-side `MAX_PRICE_IDR`, `sortOrder <= 999`, and `minSelect <= 99` checks.
  - **Fix:** Add matching `maxLength` attributes, cap digits in `formatIntegerInput`, and validate with shared Zod schemas before submit.

- [ ] **24. `Modal` renders unnamed `role="dialog"` when using `headerContent`**
  - **Locations:** [modal.tsx](../src/components/ui/modal.tsx#L66) (affects `MobileCartSheet`, `VariantPickerModal`, `ReceiptPreviewModal`).
  - **Fix:** Add an `ariaLabel?: string` fallback prop or expose `titleId` for custom header headings.

- [ ] **25. Label vs calculation disparity for percentage charges**
  - **Locations:** [settings/schemas.ts](../src/lib/settings/schemas.ts#L118) vs [pricing.ts](../src/lib/pos/pricing.ts#L56-L68).
  - **Issue:** Displays `"dari subtotal"`, while pricing computes percentage on `subtotal - discount`.
  - **Fix:** Update label to `"dari subtotal setelah diskon"` (or change pricing if pre-discount was intended).

---

## Low Severity

- [ ] **Timing side-channel on login:** [auth.ts](../src/lib/auth.ts#L51-L57) skips Argon2id when user is missing; verify against a dummy hash instead.
- [ ] **`sanitizeCallbackUrl` defense-in-depth:** [auth-actions.ts](../src/lib/actions/auth-actions.ts#L18-L23) allows `/\evil.com` (currently neutralized by Auth.js's default `redirect` callback prefixing `baseUrl`, so not an active open redirect, but unsafe if reused directly with Next.js `redirect()`).
- [ ] **Cursor tenant check:** [order-queries.ts](../src/lib/pos/order-queries.ts#L121) passes `cursor: { id }` without verifying it belongs to `storeId`.
- [ ] **Empty query params `?take=` / `?cursor=` return `400`:** [orders/route.ts](../src/app/api/orders/route.ts#L41-L42) uses `?? undefined` instead of `|| undefined`.
- [ ] **Stale `handleLoadMore` error toast & no abort signal:** [orders-history-workspace.tsx](../src/components/orders/orders-history-workspace.tsx#L163-L236).
- [ ] **Duplicate `Urutan #N` between `640–767px`:** [categories-workspace.tsx](../src/components/menu/categories-workspace.tsx#L122-L135) (`hidden sm:inline-flex` should be `hidden md:inline-flex`).
- [ ] **Drawers stay open across `< lg` → `lg+` resize:** [pos-register-workspace.tsx](../src/components/pos/pos-register-workspace.tsx#L294-L324), [orders-history-workspace.tsx](../src/components/orders/orders-history-workspace.tsx#L693-L717).
- [ ] **`SettingsHub` charge count label mismatch:** [pengaturan/page.tsx](<../src/app/(protected)/pengaturan/page.tsx#L14-L16>) counts `isActive: true` but [settings-hub.tsx](../src/components/settings/settings-hub.tsx#L38) labels it `"aturan dikonfigurasi"`.
- [ ] **Receipt preview omits `totalLines`:** [store-profile-workspace.tsx](../src/components/settings/store-profile-workspace.tsx#L329-L333).
- [ ] **Toast ID collisions & uncleaned timers:** [toast.tsx](../src/components/ui/toast.tsx#L55-L57).
- [ ] **Missing focus trap / restoration** in `Modal` and `SlideOverDrawer`.
- [ ] **Sub-44px touch targets (`min-h-9`)** on `Ubah`/`Hapus Foto` in [edit-menu-drawer.tsx](../src/components/menu/edit-menu-drawer.tsx#L398-L407) and `Tambah Opsi` in [edit-variant-drawer.tsx](../src/components/menu/edit-variant-drawer.tsx#L370).
- [ ] **Minor cleanup & drift:**
  - [route-stub.tsx](../src/components/layout/route-stub.tsx) is unused; [sales/page.tsx](<../src/app/(protected)/sales/page.tsx>) only redirects to `/kasir`.
  - Duplicated `PROTECTED_PREFIXES` between [auth.config.ts](../src/lib/auth.config.ts#L43-L67) and [proxy.ts](../src/proxy.ts#L7-L21) (`authorized` is bypassed by custom `auth(fn)` wrapper).
  - [auth.ts](../src/lib/auth.ts#L9) validates `z.email()` before `.trim()`.
  - `imageUrl` lacks a `.max()` length cap in [menu/schemas.ts](../src/lib/menu/schemas.ts#L46); `upsertVariantGroupSchema` doesn't reject duplicate `opt.id`.
  - [pricing.ts](../src/lib/pos/pricing.ts#L67-L68) doesn't clamp `PERCENTAGE` to `0..100` for defense-in-depth.
  - [variant-rules.ts](../src/lib/pos/variant-rules.ts#L13-L63) accepts duplicate/foreign option IDs (API already protects checkout).
  - [format.ts](../src/lib/format.ts#L8-L42) / [wib-date.ts](../src/lib/pos/wib-date.ts#L7-L126) lack `Number.isFinite` / invalid-date guards; `generateUuidV4` assumes `crypto.getRandomValues` exists.
  - [use-media-query.ts](../src/lib/hooks/use-media-query.ts#L18-L21) lacks legacy Safari `< 14` `addListener` fallback.
  - [health/route.ts](../src/app/api/health/route.ts#L8) is an unauthenticated, uncached `SELECT 1`.
  - [README.md](../README.md#L11) mentions PostgreSQL 16 while Docker Compose uses `postgres:18-alpine`.
  - `Cache-Control: private` on uploaded images persists on shared POS browser profiles across logout.
  - Unindexed FKs on `Order.createdById`, `Session.userId`, and `Account.userId` (low current impact).
  - `receipt-formatter.ts` only models `isSettled: boolean` (future `VOID` orders would print `"*** BELUM LUNAS ***"`).

---

## Areas That Passed Cleanly

- **Tenant isolation:** All CRUD routes, query modules, and `/api/uploads/[storeId]/[filename]` enforce `requireApiSession()` and scope strictly to `session.storeId`.
- **Upload content & path safety:** Magic-byte validation (`sharp` JPEG/PNG/WebP), WebP re-encoding (strips EXIF), UUID filenames outside `public/`, strict regex & path prefix validation, `nosniff`, and `Cache-Control: private`.
- **Authoritative checkout:** `POST /api/orders` recomputes prices/variants/charges from DB, validates `expectedGrandTotalIdr` (`409`), nulls cash fields for non-`CASH`, and atomically increments `lastOrderSeq` inside `$transaction` with `P2002` idempotency replay.
- **Zero XSS / safe React rendering:** No `dangerouslySetInnerHTML`, `innerHTML`, `window.open`, `javascript:`, or `target="_blank"`. All internal `<Link>` targets resolve to real routes.
- **Cookie & LAN HTTP behavior:** `httpOnly`, `sameSite: "lax"`, dynamic `secure` based on request protocol (works over both Caddy HTTPS and direct HTTP LAN).
- **Mobile inputs & dynamic version:** Consistent `text-base md:text-sm` prevents iOS zoom; `Button` defaults to `type="button"`; `src/lib/version.ts` dynamically loads `0.1.0` from `package.json`.
