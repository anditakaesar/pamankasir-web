# Audit Report — Implementation, Disparity, Bugs & Security

- **Date:** 2026-12-25 (re-scan of `2026-12-24` report)
- **Baseline:** `main` at `94c78f5` (post-`M6`–`M9` Multi-Tenant RBAC, `package.json` version `v1.0.0`)
- **Scope:** Auth, `proxy.ts`, M9 RBAC/multi-tenant admin & store APIs, storage, all API routes, Prisma schema/migrations/seed, POS/menu/settings/printer/i18n domain libraries, UI components and App Router pages, and production deployment configs (`Dockerfile`, `docker-compose.prod.yml`, `Caddyfile`, `docs/deployment.md`).
- **Critical findings:** **0** (no unauthenticated data exposure, SQL injection, cross-tenant `storeId` IDOR, XSS, path traversal, or SVG/HTML upload bypass).

## Summary

| Severity | Open | Partial | Focus                                                                       |
| -------- | ---- | ------- | --------------------------------------------------------------------------- |
| High     | 0    | 0       | All 6 High-severity findings resolved (`2026-12-25`).                       |
| Medium   | 0    | 0       | All 20 Medium-severity items (17 open + 3 partial) resolved (`2026-12-25`). |
| Low      | 0    | 0       | All 13 Low-severity findings resolved (`2026-12-25`).                       |

---

## Resolved Since `2026-12-24`

- [x] **High #1 — No RBAC (`OWNER` vs `CASHIER`) enforcement on any API route** _(Resolved in M9)_
  - Replaced `UserRole` enum with 5-table store-scoped RBAC (`Permission`, `Role`, `RolePermission`, `StoreMembership`, `UserStoreRole`), enforced `requireApiPermission(...)` and `requireApiSuperAdminGuard()` across all API routes, isolated `/admin/*` vs store routes, and added dedicated `PATCH /api/menu-items/[id]/status`. _(See **New M9** High #1 and Medium #26–#28 for subtle gaps found in the new RBAC code.)_
- [x] **High #5 — SSR hydration mismatch on `createPortal`** _(Resolved)_
  - Both [receipt-preview-modal.tsx](../src/components/pos/receipt-preview-modal.tsx#L228) and [printer-settings-workspace.tsx](../src/components/settings/printer-settings-workspace.tsx#L718) now gate `createPortal` behind `isMounted` via `useSyncExternalStore`.
- [x] **Medium #21 — Mobile dead-end & missing padding on Phase 2 settings stubs** _(Resolved in M6)_
  - [whatsapp-template-workspace.tsx](../src/components/settings/whatsapp-template-workspace.tsx) and [language-legal-workspace.tsx](../src/components/settings/language-legal-workspace.tsx) are full workspaces with `<MobileTopBar backHref="/pengaturan" ... />` and `px-4 py-4 md:p-0`.
- [x] **Low — Drawers stay open across `< lg` → `lg+` resize** _(Resolved)_
  - Both [pos-register-workspace.tsx](../src/components/pos/pos-register-workspace.tsx#L112-L123) and [orders-history-workspace.tsx](../src/components/orders/orders-history-workspace.tsx#L111-L112) auto-close portrait/mobile drawers via `matchMedia("(min-width: 1024px)")`.
- [x] **High #1 (NEW — M9) — Non-Owner privilege escalation via role assignment** _(Resolved `2026-12-25`)_
  - `assertCanManageMember` ([service.ts](../src/lib/rbac/service.ts)) and `POST`/`PATCH` `/api/store/members` enforce that non-Owners can only assign roles and edit members whose permissions they hold; [members-workspace.tsx](../src/components/settings/members-workspace.tsx) and [edit-member-drawer.tsx](../src/components/settings/edit-member-drawer.tsx) mirror those locks.
- [x] **High #2 — Login rate limiting, lockout & password `.max(128)` cap** _(Resolved `2026-12-25`)_
  - Added bounded in-memory lockout limiters ([rate-limit.ts](../src/lib/security/rate-limit.ts)), wired IP + `(ip, email)` progressive backoff, failure logging, and `.max(128)` password caps in [auth.ts](../src/lib/auth.ts) and [auth-actions.ts](../src/lib/actions/auth-actions.ts).
- [x] **High #3 — Upload buffering, Sharp decompression limits, Caddy cap & disk quota** _(Resolved `2026-12-25`)_
  - Added `request_body { max_size 6MB }` in [Caddyfile](../Caddyfile), per-store upload rate limiting (`30/10m`), `Content-Length` pre-check + bounded stream reader in [menu-image/route.ts](../src/app/api/uploads/menu-image/route.ts), strict Sharp pixel/page/dimension limits, and configurable per-store disk quota (`MAX_STORE_UPLOAD_BYTES`, default `200 MB`) in [local-disk.ts](../src/lib/storage/local-disk.ts).
- [x] **High #4 — PostgreSQL `INT4` overflow on order money fields** _(Resolved `2026-12-25`)_
  - Enforced `MAX_INT4 = 2_147_483_647` and `MAX_OPEN_CHARGE_ENTRIES = 50` in [order-schemas.ts](../src/lib/pos/order-schemas.ts) and validated all server-computed totals/lines/payments via `findOrderMoneyOverflow` in [pricing.ts](../src/lib/pos/pricing.ts) and [orders/route.ts](../src/app/api/orders/route.ts) (`400`, keeping 100% discounts valid).
- [x] **High #6 — Editing missing/deactivated cart item strips variants** _(Resolved `2026-12-25`)_
  - [pos-register-workspace.tsx](../src/components/pos/pos-register-workspace.tsx) blocks editing with a toast (`pos.itemUnavailableEdit`) when `!liveItem` instead of opening `VariantPickerModal` with `variantGroups: []`.
- [x] **High #7 — Checkout rotates `idempotencyKeyRef` on `5xx` errors** _(Resolved `2026-12-25`)_
  - [payment-checkout-workspace.tsx](../src/components/pos/payment-checkout-workspace.tsx) clears `idempotencyKeyRef.current` only on `4xx` responses, preserving it across `5xx` and network errors.
- [x] **Medium #8 — TOCTOU race conditions & unhandled Prisma errors in CRUD routes** _(Resolved `2026-12-25`)_
  - Added [prisma-errors.ts](../src/lib/db/prisma-errors.ts) (`P2025 → 404`, `P2002`/`P2003 → 409`), moved existence/FK/`_count` checks inside `$transaction` (with `Store` row locking on reorder/delete), and handled `orderNumber` `P2002` collisions in [orders/route.ts](../src/app/api/orders/route.ts).
- [x] **Medium #9 — JWT revocation & `rememberMe` default** _(Resolved `2026-12-25`)_
  - Live DB verification in `auth-guard.ts` (M9) plus `rememberMe` now defaults unchecked (`12h` session unless opted into `30d`) in [login-form.tsx](../src/components/auth/login-form.tsx).
- [x] **Medium #10 — CSRF `Origin` validation on mutating API routes** _(Resolved `2026-12-25`)_
  - Added [csrf.ts](../src/lib/security/csrf.ts) and enforced `isSameOriginMutation` in [proxy.ts](../src/proxy.ts) for all mutating `/api/**` routes (`403`).
- [x] **Medium #11 — Orphaned uploads & shared-image deletion bug** _(Resolved `2026-12-25`)_
  - [edit-menu-drawer.tsx](../src/components/menu/edit-menu-drawer.tsx) now validates before upload and clears `pendingFile` immediately after upload; [menu-items/[id]/route.ts](../src/app/api/menu-items/%5Bid%5D/route.ts) checks `menuItem.count({ where: { storeId, imageUrl } }) === 0` before deleting files.
- [x] **Medium #12 — `CartProvider` cross-store `sessionStorage` overwrite** _(Resolved `2026-12-25`)_
  - Added `key={session.storeId}` in [kasir/layout.tsx](<../src/app/(protected)/kasir/layout.tsx>) and tracked `hydratedKeyRef.current === storageKey` in [cart-provider.tsx](../src/components/pos/cart-provider.tsx).
- [x] **Medium #13 — Stacked `Modal` + `SlideOverDrawer` both close on `Escape`** _(Resolved `2026-12-25`)_
  - Added [overlay-stack.ts](../src/components/ui/overlay-stack.ts) with ref-counted scroll lock and top-only `Escape` handling in [modal.tsx](../src/components/ui/modal.tsx) and [slide-over-drawer.tsx](../src/components/ui/slide-over-drawer.tsx).
- [x] **Medium #14 — `prisma/seed.ts` hazards** _(Resolved `2026-12-25`)_
  - Omitted `lastOrderSeq` from `store.update`, enforced min 8-char seed passwords (warning on dev defaults), and refused to reassign/demote existing users across stores or superadmin status in [seed.ts](../prisma/seed.ts).
- [x] **Medium #15 — `CUSTOM` variant groups allow `minSelect > options.length`** _(Resolved `2026-12-25`)_
  - Added `superRefine` rejection in [menu/schemas.ts](../src/lib/menu/schemas.ts).
- [x] **Medium #16 — Missing HTTP security headers** _(Resolved `2026-12-25`)_
  - Configured `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` in both [Caddyfile](../Caddyfile) (plus HSTS and `-Server`) and [next.config.ts](../next.config.ts) (`poweredByHeader: false`).
- [x] **Medium #17 — `Dockerfile` `migrate` stage fragility** _(Resolved `2026-12-25`)_
  - Added explicit `RUN bunx prisma generate` in the `migrate` stage of [Dockerfile](../Dockerfile).
- [x] **Medium #18 — Charges mutations stale `/kasir` layout & `/pengaturan`** _(Resolved `2026-12-25`)_
  - Updated [charges/route.ts](../src/app/api/charges/route.ts) and [charges/[id]/route.ts](../src/app/api/charges/%5Bid%5D/route.ts) to call `revalidatePath("/kasir", "layout")` and `revalidatePath("/pengaturan")`.
- [x] **Medium #19 — Missing FK indexes on `OrderItem.menuItemId` and `OrderCharge.chargeId`** _(Resolved `2026-12-25`)_
  - Added both indexes to [schema.prisma](../prisma/schema.prisma) and created additive migration [migration.sql](../prisma/migrations/20261225102500_add_order_fk_indexes/migration.sql).
- [x] **Medium #20 — Receipt formatter surrogate-pair splitting & control characters** _(Resolved `2026-12-25`)_
  - Added `sanitizeReceiptText` and Unicode code-point-aware slicing/wrapping in [receipt-formatter.ts](../src/lib/pos/receipt-formatter.ts).
- [x] **Medium #22 — `OrderTicketPanel` crushes item list on short viewports** _(Resolved `2026-12-25`)_
  - Added `min-h-[120px]` to the ticket item list and `max-h-[108px] overflow-y-auto` to charge chips in [order-ticket-panel.tsx](../src/components/pos/order-ticket-panel.tsx).
- [x] **Medium #23 — Missing client `maxLength` & upper-bound checks (+ `formatIntegerInput` overflow)** _(Resolved `2026-12-25`)_
  - Added matching `maxLength` attributes in POS inputs, capped `formatIntegerInput` to 12 digits, and pre-validated menu/category/variant drawers with shared Zod schemas.
- [x] **Medium #24 — `Modal` unnamed `role="dialog"` with `headerContent`** _(Resolved `2026-12-25`)_
  - Added `ariaLabel` fallback prop to [modal.tsx](../src/components/ui/modal.tsx) and passed labels in `MobileCartSheet`, `VariantPickerModal`, and `ReceiptPreviewModal`.
- [x] **Medium #25 — Percentage charge label vs post-discount calculation disparity** _(Resolved `2026-12-25`)_
  - Updated labels to `"dari subtotal setelah diskon"` / `"of subtotal after discount"` in [settings/schemas.ts](../src/lib/settings/schemas.ts) and [edit-charge-drawer.tsx](../src/components/settings/edit-charge-drawer.tsx).
- [x] **Medium #26 (NEW — M9) — Last-active-Owner TOCTOU, stale RBAC checks & role delete cascade** _(Resolved `2026-12-25`)_
  - Locked `Store` row (`FOR UPDATE`) in `assertNotLastActiveOwner`, moved target/role reads & assertions inside `$transaction` across store/admin member & role routes, mapped `P2025`/`P2002`, and returned `409 Conflict` when deleting roles with assigned users.
- [x] **Medium #27 (NEW — M9) — `User.isActive` vs `StoreMembership.isActive` split** _(Resolved `2026-12-25`)_
  - Added distinct _Platform Suspended_ vs _Store Inactive_ badges in [users-workspace.tsx](../src/components/admin/users-workspace.tsx) and [members-workspace.tsx](../src/components/settings/members-workspace.tsx), and allowed Super Admin to toggle `membershipIsActive` via [admin/users/[id]/route.ts](../src/app/api/admin/users/%5Bid%5D/route.ts).
- [x] **Medium #28 (NEW — M9) — `updateMemberSchema` permits `roleIds: []`** _(Resolved `2026-12-25`)_
  - Enforced `roleIdsSchema` (`.min(1)`) on `updateMemberSchema` and `adminUpdateUserSchema` in [rbac/schemas.ts](../src/lib/rbac/schemas.ts).
- [x] **Low — Timing side-channel on login** _(Resolved `2026-12-25`)_
  - [auth.ts](../src/lib/auth.ts) now runs Argon2id against a lazily hashed dummy password on missing/inactive users, memberships, or stores.
- [x] **Low — `sanitizeCallbackUrl` defense-in-depth** _(Resolved `2026-12-25`)_
  - [auth-actions.ts](../src/lib/actions/auth-actions.ts) rejects backslashes/control chars and validates parsed origin is local.
- [x] **Low — Cursor tenant check & empty query params** _(Resolved `2026-12-25`)_
  - [order-queries.ts](../src/lib/pos/order-queries.ts) validates `cursor` belongs to `storeId`; [orders/route.ts](../src/app/api/orders/route.ts) uses `|| undefined` for optional query params.
- [x] **Low — Stale error toast & missing `AbortSignal` on `handleLoadMore`** _(Resolved `2026-12-25`)_
  - [orders-history-workspace.tsx](../src/components/orders/orders-history-workspace.tsx) checks `seq === requestSeqRef.current` in `catch` and cancels stale load-more requests.
- [x] **Low — Duplicate `Urutan #N`, receipt preview `totalLines`, toast IDs/timers, touch targets** _(Resolved `2026-12-25`)_
  - Changed `sm:inline-flex` → `md:inline-flex` in [categories-workspace.tsx](../src/components/menu/categories-workspace.tsx), rendered `totalLines` in [store-profile-workspace.tsx](../src/components/settings/store-profile-workspace.tsx), switched [toast.tsx](../src/components/ui/toast.tsx) to monotonic IDs with timer cleanup, and bumped photo/option buttons to `min-h-11`.
- [x] **Low — Focus trap & restoration in `Modal` / `SlideOverDrawer`** _(Resolved `2026-12-25`)_
  - Added `trapFocusInContainer` and `focusInitialOverlayElement` in [overlay-stack.ts](../src/components/ui/overlay-stack.ts) and wired focus capture/restoration in [modal.tsx](../src/components/ui/modal.tsx) and [slide-over-drawer.tsx](../src/components/ui/slide-over-drawer.tsx).
- [x] **Low (NEW — M9) — UI/API polish & consistency** _(Resolved `2026-12-25`)_
  - Replaced `window.confirm` with `<Modal>` in role deletion, added `maxLength` attributes across M9 drawers, caught `P2025` in `status/route.ts` and `admin/stores/[id]/route.ts`, blocked renaming system roles (`OWNER`/`CASHIER`) in API & UI, localized remaining Indonesian strings in `menu-catalog-workspace.tsx` & `edit-charge-drawer.tsx`, updated `settings.chargesSubtitle` to active rules, added cookie fallback in `no-access/page.tsx`, and deduplicated `auth()` via `cache()` in `auth-guard.ts`.
- [x] **Low — Minor cleanup & drift** _(Resolved `2026-12-25`)_
  - Deleted unused `route-stub.tsx` and legacy `/sales` redirect, exported/reused `STORE_PROTECTED_PREFIXES` between `auth.config.ts` and `proxy.ts`, trimmed email before `z.email()`, added `imageUrl` `.max(512)` and duplicate `opt.id` schema checks, clamped `PERCENTAGE` charges to `0..100`, validated option IDs in `variant-rules.ts`, guarded `format.ts`/`wib-date.ts`/`generateUuidV4`, added Safari `< 14` listener fallback in `use-media-query.ts`, added a 5s in-memory cache to `/api/health`, updated `README.md` to PostgreSQL 18, added `VOID` receipt banner support, and added FK indexes on `Order.createdById`, `Session.userId`, and `Account.userId` ([migration.sql](../prisma/migrations/20261225103500_add_remaining_fk_indexes/migration.sql)). _(Kept `Cache-Control: private, max-age=31536000, immutable` on menu images for snappy POS loading.)_

---

## High Severity

_No open High-severity findings remaining._

---

## Medium Severity

_No open Medium-severity findings remaining._

---

## Low Severity

_No open Low-severity findings remaining._

---

## Areas That Passed Cleanly

- **Tenant isolation & two-tier auth:** All store CRUD routes, query modules, and `/api/uploads/[storeId]/[filename]` enforce `requireApiPermission(...)` and scope strictly to `session.storeId`; Super Admin routes enforce `requireApiSuperAdminGuard()` and block store data access.
- **Upload content & path safety:** Magic-byte validation (`sharp` JPEG/PNG/WebP), WebP re-encoding (strips EXIF), UUID filenames outside `public/`, strict regex & path prefix validation, `nosniff`, and `Cache-Control: private`.
- **Authoritative checkout:** `POST /api/orders` recomputes prices/variants/charges from DB, validates `expectedGrandTotalIdr` (`409`), nulls cash fields for non-`CASH`, and atomically increments `lastOrderSeq` inside `$transaction` with `P2002` idempotency replay.
- **ESC/POS safety (M8):** `sanitizeEscPosAscii` restricts raw Bluetooth/USB printer output to printable 7-bit ASCII (`0x20..0x7E`), preventing ESC/POS command injection.
- **Safe rendering & external links:** No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `javascript:` URLs. `window.open` ([whatsapp-formatter.ts](../src/lib/pos/whatsapp-formatter.ts#L220)) and `target="_blank"` legal links ([language-legal-workspace.tsx](../src/components/settings/language-legal-workspace.tsx#L230-L235)) properly use `noopener,noreferrer`.
- **Cookie & LAN HTTP behavior:** `httpOnly`, `sameSite: "lax"`, dynamic `secure` based on request protocol (works over both Caddy HTTPS and direct HTTP LAN).
- **Mobile inputs & dynamic version:** Consistent `text-base md:text-sm` prevents iOS zoom; `Button` defaults to `type="button"`; `src/lib/version.ts` dynamically loads `1.0.0` from `package.json`.
