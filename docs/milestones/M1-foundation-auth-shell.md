# M1 — Foundation, Prisma Schema, Auth & App Shell

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page 1 (`Design System & Components`), `01. Masuk` (`1280×800`), `16. Masuk (Tablet Portrait)` (`768×1024`)  
> **Target Effort:** ~32–38 work-hours (1 mid-level fullstack dev, ~1 week)  
> **Prerequisite:** None (first milestone)

---

## Objective

Establish the database foundation, design system tokens, reusable UI primitives, Email/Password authentication, and authenticated POS app shell (`NavRail` + responsive `SettingsSidebar`) so Milestones M2–M5 can plug directly into typed Prisma queries, tenant-scoped auth guards, and consistent M3 Teal touch components.

---

## Scope

### In Scope

- Local **PostgreSQL 18 Alpine** via `docker-compose.yml` (Docker & Podman Compose compatible, `docker.io/library/postgres:18-alpine`) + **Prisma v6** ORM schema (Phase 1 + Phase 2-ready) + idempotent `Kopi & Co.` seed script.
- Single root layout (`src/app/layout.tsx`, `lang="id"`) fixing the starter's duplicate `<html><body>` layouts.
- Tailwind CSS v4 `@theme` light-mode M3 Teal (`#006A60`) tokens (matched to `pos-web.figcraft` variables) and `Inter` + `JetBrains Mono` fonts.
- Core UI component library under `src/components/ui/` (`44px+` touch targets).
- **Login-only Auth.js (NextAuth v5)** with Credentials (Email/Password verified via `argon2id` helper `src/lib/password.ts`), dynamic JWT expiry (`30 days` checked / `12 hours` unchecked for `Tetap masuk di perangkat kasir ini`), Next.js 16 `src/proxy.ts` split auth config (`auth.config.ts` + `auth.ts`), and tenant-scoped `requireSession()` / `requireApiSession()` guards.
- Responsive **`01. Masuk`** (`1280×800` 2-column split) and **`16. Masuk (Tablet Portrait)`** (`768×1024` stacked banner) at `/masuk` (login-only; Google SSO and `Lupa kata sandi?` omitted/hidden in M1).
- Protected app shell (`88px` `NavRail`, responsive `SettingsSidebar`: `240px` left sidebar on `lg+` / horizontal scrollable tab strip on `< lg`, store avatar, sign-out) with clean route stubs for `/kasir`, `/pesanan`, `/menu`, and `/pengaturan/*`.

### Out of Scope (Deferred to Later Milestones)

- Interactive POS catalog / cart / variant modal (M2).
- Payment keypad / 58mm print CSS / Order history (M3).
- Menu / Category / Variant / Store / Charge CRUD forms & image uploads (M4–M5).
- **Google SSO, Email/Password sign-up (`/daftar`), and password reset (`Lupa kata sandi?`)** (post-MVP; Prisma `Account`, `Session`, and `VerificationToken` tables are already modeled).
- **Mobile phone (`< 768px`) bottom navigation layouts** (M1 targets `768×1024` Tablet Portrait and `1280×800` Landscape / Desktop).
- Multi-staff invite & RBAC UI (modeled in Prisma now; UI post-MVP).

---

## Sub-Tasks & Work Breakdown

### M1.1 — Infrastructure, Dependencies & Scripts (~4–5h)

#### Dependencies Installed

```bash
bun add prisma@^6 @prisma/client@^6 next-auth@beta @auth/prisma-adapter argon2 zod lucide-react clsx tailwind-merge
```

_(No `tsx` needed — Bun runs TypeScript directly via `bun prisma/seed.ts`. `argon2`, `@prisma/client`, `@prisma/engines`, and `prisma` lifecycle scripts are approved via `bun pm trust`.)_

#### Files Created / Modified

- **[NEW] `docker-compose.yml`**: PostgreSQL 18 Alpine container (`docker.io/library/postgres:18-alpine`, `paman_kasir_db`, port `5432`, persistent volume mounted at `/var/lib/postgresql` per PG 18 `PGDATA` layout, healthcheck). Works with both `docker compose up -d` and `podman compose up -d` (using the fully-qualified `docker.io/library/` image name avoids Podman short-name resolution errors).
- **[NEW] `.env.example`**:
  ```env
  DATABASE_URL="postgresql://postgres:postgres@localhost:5432/paman_kasir?schema=public"
  AUTH_SECRET="replace-with-openssl-rand-base64-32"
  NEXT_PUBLIC_APP_URL="http://localhost:3000"
  UPLOAD_DIR="./storage/uploads"

  # Optional seed overrides (defaults to kasir@kopidanco.id / kopidanco123 in dev)
  # SEED_OWNER_EMAIL="kasir@kopidanco.id"
  # SEED_OWNER_PASSWORD=""

  # Post-MVP (Google SSO deferred from M1)
  # AUTH_GOOGLE_ID=""
  # AUTH_GOOGLE_SECRET=""
  ```
- **[MODIFY] `next.config.ts`**: Add `serverExternalPackages: ["argon2"]` so Turbopack leaves the native `.node` binding external.
- **[MODIFY] `package.json`**: Add convenience scripts:
  - `"db:generate": "prisma generate"`
  - `"db:migrate": "prisma migrate dev"`
  - `"db:seed": "bun prisma/seed.ts"`
  - `"db:studio": "prisma studio"`
  - `"db:reset": "prisma migrate reset"`

---

### M1.2 — Prisma v6 Schema, Password Helper & `Kopi & Co.` Seed (~6–8h)

#### Files Created

- **[NEW] `prisma/schema.prisma`** (Prisma v6 classic `prisma-client-js` generator + `DATABASE_URL`):
  - **Enums**:
    - `UserRole`: `OWNER`, `CASHIER`
    - `OrderType`: `DINE_IN`, `TAKEAWAY`
    - `PaymentMethod`: `CASH`, `QRIS`, `CARD`
    - `OrderStatus`: `OPEN`, `PAID`, `VOID`
    - `SelectionRule`: `OPTIONAL_SINGLE`, `REQUIRED_SINGLE`, `MULTIPLE`, `CUSTOM`
    - `ChargePricingType`: `PERCENTAGE`, `FIXED`, `OPEN`
    - `WhatsappChannel`: `WA_WEB`, `CLIPBOARD`
    - `PrintMode`: `BROWSER_58MM`, `WEB_BLUETOOTH`, `WEB_USB`
    - `AppLanguage`: `ID`, `EN`
  - **Auth.js + Tenancy Models**:
    - `Store`: `id`, `name`, `address`, `phone`, `lastOrderSeq (Int @default(0))`, `whatsappChannel`, `whatsappTemplate`, `language`, `printMode`, `createdAt`, `updatedAt`.
    - `User`: `id`, `name`, `email @unique`, `emailVerified`, `image`, `passwordHash (String?)`, `role (UserRole @default(OWNER))`, `storeId` (FK → `Store`), Auth.js `accounts[]`, `sessions[]`, `orders[]`.
    - `Account`, `Session`, `VerificationToken` (standard Auth.js adapter tables kept ready for post-MVP Google SSO).
  - **Catalog Models**:
    - `Category`: `id`, `storeId`, `name`, `iconKey`, `colorTone`, `sortOrder (Int)`, `@@index([storeId, sortOrder])`.
    - `MenuItem`: `id`, `storeId`, `categoryId`, `name`, `description`, `priceIdr (Int)`, `imageUrl`, `isActive (Boolean @default(true))`, `@@index([storeId, isActive])`, `@@index([storeId, categoryId])`.
    - `VariantGroup`: `id`, `storeId`, `name`, `selectionRule`, `minSelect (Int)`, `maxSelect (Int?)`, `sortOrder (Int)`, `@@index([storeId, sortOrder])`.
    - `VariantOption`: `id`, `variantGroupId`, `name`, `priceDeltaIdr (Int @default(0))`, `sortOrder (Int)`, `@@index([variantGroupId, sortOrder])`.
    - `MenuItemVariantGroup`: join table `(menuItemId, variantGroupId)` with composite PK and `sortOrder`.
  - **Charges & Orders Models**:
    - `AdditionalCharge`: `id`, `storeId`, `name`, `pricingType`, `value (Int @default(0))` _(percentage whole number or IDR)_, `autoApply (Boolean)`, `isActive (Boolean)`, `sortOrder (Int)`, `@@index([storeId, sortOrder])`.
    - `Order`: `id`, `storeId`, `orderNumber` _(e.g. `#ORD-018`)_, `orderType`, `customerName`, `note`, `subtotalIdr (Int)`, `discountIdr (Int @default(0))`, `chargesTotalIdr (Int @default(0))`, `grandTotalIdr (Int)`, `paymentMethod`, `cashReceivedIdr (Int?)`, `changeDueIdr (Int?)`, `status`, `createdById (String?)` (`onDelete: SetNull`), `createdAt`, `@@unique([storeId, orderNumber])`, `@@index([storeId, createdAt])`.
    - `OrderItem`: immutable receipt line snapshot (`id`, `orderId`, `menuItemId?` `onDelete: SetNull`, `itemName`, `unitPriceIdr`, `variantSummary`, `itemNote`, `qty`, `lineTotalIdr`).
    - `OrderCharge`: immutable applied charge snapshot (`id`, `orderId`, `chargeId?` `onDelete: SetNull`, `chargeName`, `pricingType`, `rateOrValue`, `amountIdr`).
- **[NEW] `src/lib/db.ts`**: Global-cached `PrismaClient` singleton for Next.js dev HMR.
- **[NEW] `src/lib/password.ts`**: Minimal `argon2id` helper exporting `hashPassword(password)` and `verifyPassword(hash, password)` (returns `false` on mismatch or malformed hash).
- **[NEW] `prisma/seed.ts`**: Idempotent seed (deterministic IDs + `upsert`, safe to re-run without overwriting changed owner passwords) creating:
  - Store: `Kopi & Co.` (`Jl. Senopati No. 45, Jakarta Selatan`, `+62 812-3456-7890`, `lastOrderSeq: 18`, WhatsApp template `Transfer BCA 1234567890...`).
  - Demo owner user: `SEED_OWNER_EMAIL` (default `kasir@kopidanco.id`) / `SEED_OWNER_PASSWORD` (default `kopidanco123` in dev; throws if unset in production), hashed via `hashPassword()` (`argon2id`).
  - 3 Categories: `Kopi` (`#1`), `Teh` (`#2`), `Roti & Kue` (`#3`).
  - 10 Menu items (9 active matching `02. Kasir` + `Cinnamon Roll` inactive matching `07. Daftar Menu`).
  - 3 Variant groups (`Ukuran Gelas`, `Pilihan Susu`, `Tingkat Gula`) + options + attachments.
  - 4 Additional charges (`Pajak (PB1)` 10% auto, `Biaya Layanan` 5% auto, `Biaya Kemasan` Rp 2.000 optional, `Ongkir` open optional).
  - 5 Sample completed orders (`#ORD-014`–`#ORD-018`) matching `06. Pesanan`, with exact IDR math and WIB timestamps.

---

### M1.3 — Design System Tokens & UI Primitives (~8–10h)

#### Files Created / Modified

- **[NEW] `src/app/layout.tsx`**: Single root layout (`<html lang="id">`), loads `Inter` (`--font-inter`) and `JetBrains_Mono` (`--font-mono-receipt`) via `next/font/google`, imports `@/app/globals.css`, renders `<ToastProvider>{children}</ToastProvider>`.
- **[DELETE] `src/app/(app)/layout.tsx`**: Removed so there is no duplicate `<html><body>` root layout.
- **[MODIFY] `src/app/globals.css`**: Replace starter slate/indigo variables and dark mode query with exact M3 Teal light-mode `@theme` tokens extracted from `docs/pos-web.figcraft`:
  - Brand: `--color-primary: #006a60`, `--color-primary-hover: #00574f`, `--color-primary-container: #ccfbf1`, `--color-on-primary-container: #00201c`, `--color-active-pill: #d1e8e4`
  - Surfaces: `--color-canvas: #f6f8f8`, `--color-surface: #ffffff`, `--color-surface-subtle: #f8fafa`, `--color-surface-tonal: #eef2f2`
  - Borders & Text: `--color-border-subtle: #e2e8f0`, `--color-border-strong: #cbd5e1`, `--color-ink-primary: #171d1c`, `--color-ink-secondary: #475569`, `--color-ink-muted: #64748b`
  - Status: `--color-success: #15803d`, `--color-success-bg: #dcfce7`, `--color-danger: #ba1a1a`, `--color-danger-bg: #fee2e2`
  - Category accents: Kopi (`#efebe9` / `#5d4037`), Teh (`#dcfce7` / `#15803d`), Roti & Kue (`#fef3c7` / `#b45309`)
- **[NEW] `src/lib/format.ts`**: Shared `cn(...)` (`clsx` + `tailwind-merge`), `formatIdr(amount: number)` (`Rp 35.000`), and `getStoreInitials(name: string)` (`KC`).
- **[NEW] `src/components/ui/`** (all interactive controls enforce `min-h-11` / `44px+` touch targets):
  - `button.tsx` — variants: `primary`, `outlined`, `tonal`, `destructive`, `ghost`, `icon`
  - `chip.tsx` — selectable chip (`selected` shows `#D1E8E4` + leading check icon)
  - `switch.tsx` — accessible toggle switch (`role="switch"`, `aria-checked`)
  - `input.tsx` — labeled field with optional leading icon / prefix (`Rp`, `%`) / trailing slot / error message
  - `search-input.tsx` — pill search field (`#EEF2F2`) with leading magnifying glass & clear button
  - `badge.tsx` — status pills (`success`, `danger`, `primary`, `neutral`)
  - `qty-stepper.tsx` — `− qty +` stepper (`36px` / `44px` sizes)
  - `modal.tsx` — centered dialog with backdrop scrim, Escape key close, and `44×44` close button
  - `slide-over-drawer.tsx` — right slide-over drawer (`w-[460px]` / `w-[420px]`) with sticky header & footer
  - `toast.tsx` — lightweight toast notifications context

---

### M1.4 — Authentication (Auth.js v5 Split Config, `proxy.ts`, Login-Only `/masuk`) (~8–10h)

#### Files Created / Modified

- **[NEW] `src/types/next-auth.d.ts`**: Module augmentation typing `id`, `storeId`, `role`, `rememberMe`, and `expiresAt` on `User`, `Session`, and `JWT`.
- **[NEW] `src/lib/auth.config.ts`**: Edge-safe Auth.js v5 config (zero Prisma or `argon2` imports):
  - JWT strategy (`maxAge: 30 * 24 * 60 * 60`).
  - `jwt` callback enforces `token.expiresAt` (**30 days** if `rememberMe` checked, **12 hours** if unchecked).
  - `session` callback exposes `session.user.id`, `session.user.storeId`, and `session.user.role`.
  - Custom pages: `{ signIn: "/masuk" }`.
- **[NEW] `src/lib/auth.ts`**: Spreads `authConfig` and attaches `Credentials` provider validating `{ email, password, rememberMe }` via `zod` (`z.email()`) and verifying against `user.passwordHash` via `verifyPassword()` (`argon2id`). Google SSO & `PrismaAdapter` are deferred to post-MVP.
- **[NEW] `src/proxy.ts`**: Next.js 16 Proxy convention (replaces deprecated `middleware.ts`), redirecting unauthenticated requests on `/kasir`, `/pesanan`, `/menu`, `/pengaturan`, and `/sales` to `/masuk?callbackUrl=...`, and redirecting authenticated requests on `/masuk` to `/kasir`.
- **[NEW] `src/app/api/auth/[...nextauth]/route.ts`**: Exports `{ GET, POST }` from `handlers`.
- **[NEW] `src/lib/auth-guard.ts`**: Server-side `requireSession()` (redirects to `/masuk`) and `requireApiSession()` (returns `null` for `401` JSON responses).
- **[NEW] `src/lib/actions/auth-actions.ts`**: `loginAction` (safe `callbackUrl` validation + Indonesian error messages) and `logoutAction` (`signOut({ redirectTo: "/masuk" })`).
- **[NEW] `src/app/(auth)/masuk/page.tsx`** + **`src/components/auth/login-form.tsx`**:
  - Matches **`01. Masuk`** (`lg:` 2-column split: `560px` Deep Teal `#006A60` hero panel + centered `448px` login card) and **`16. Masuk (Tablet Portrait)`** (`< lg`: stacked banner + centered `480px` login card).
  - Standardized version label: `v1.6.0`.
  - Login-only Email/Password form with password visibility toggle, `Tetap masuk di perangkat kasir ini` checkbox (default checked), and `"Butuh akses kasir? Hubungi Pemilik Toko"`. Google SSO button and `Lupa kata sandi?` link are hidden in M1.
- **[MODIFY] `src/app/(app)/page.tsx`**: Redirects authenticated users to `/kasir` and unauthenticated users to `/masuk`.

---

### M1.5 — Authenticated App Shell (`NavRail` & Responsive `SettingsSidebar`) + Route Stubs (~6–7h)

#### Files Created / Modified

- **[NEW] `src/components/layout/nav-rail.tsx`**: Fixed `88px` left vertical rail (`Kasir`, `Pesanan`, `Menu`, `Pengaturan`, store initials avatar `KC`, `Keluar` Server Action button).
- **[NEW] `src/components/layout/settings-sidebar.tsx`**:
  - `lg+` (`1024px+`): `240px` left secondary sidebar with `Profil Toko`, `Biaya Tambahan`, `Printer 58mm`, `Template WhatsApp`, `Bahasa & Legal`, and `Paman Kasir v1.6.0` / `{storeName} • Lisensi AGPLv3` footer.
  - `< lg` (`768×1024` Tablet Portrait): compact horizontal scrollable pill tab bar at the top so settings content uses full width beside `NavRail`.
- **[NEW] `src/components/layout/route-stub.tsx`**: Shared stub view for upcoming milestone routes.
- **[MODIFY] `src/app/(protected)/layout.tsx`**: Calls `requireSession()`, fetches active `Store` name, renders `flex h-dvh overflow-hidden bg-canvas` with `<NavRail />` and `<main>`.
- **[NEW] `src/app/(protected)/pengaturan/layout.tsx`**: Responsive `flex-col lg:flex-row` pairing `<SettingsSidebar />` with scrollable content pane.
- **[NEW] / [MODIFY] Route Stubs**:
  - `src/app/(protected)/kasir/page.tsx`
  - `src/app/(protected)/sales/page.tsx` (redirects to `/kasir`)
  - `src/app/(protected)/pesanan/page.tsx`
  - `src/app/(protected)/menu/page.tsx`
  - `src/app/(protected)/pengaturan/page.tsx` (redirects to `/pengaturan/profil-toko`)
  - `src/app/(protected)/pengaturan/profil-toko/page.tsx`
  - `src/app/(protected)/pengaturan/biaya-tambahan/page.tsx`
  - `src/app/(protected)/pengaturan/printer/page.tsx`
  - `src/app/(protected)/pengaturan/whatsapp/page.tsx`
  - `src/app/(protected)/pengaturan/bahasa-legal/page.tsx`

---

## Definition of Done & Verification Checklist

### Automated Verification

- [x] `docker compose up -d` (Podman Compose / Docker Compose) starts PostgreSQL 18 Alpine cleanly (`docker.io/library/postgres:18-alpine`)
- [x] `bun run db:generate && bun run db:migrate && bun run db:seed` completes with zero errors (and re-running `bun run db:seed` is idempotent).
- [x] `bun run typecheck` (`tsc --noEmit`) passes with 0 errors.
- [x] `bun run lint` (`eslint`) passes with 0 errors.
- [x] Prettier passes on all M1 files (`src/`, `prisma/seed.ts`, `M1-foundation-auth-shell.md`); note pre-existing unrelated markdown docs outside M1 still have formatting diffs under full `bun run format:check`.
- [x] `bun run build` produces a clean Next.js production build.

### Manual & Visual Verification

- [ ] Visiting `/kasir`, `/pesanan`, `/menu`, `/pengaturan`, or `/sales` while logged out redirects immediately to `/masuk`.
- [ ] Invalid credentials show a clear Bahasa Indonesia error message (`"Email atau kata sandi tidak sesuai."`) without crash.
- [ ] Logging in with seeded `kasir@kopidanco.id` / `kopidanco123` redirects to `/kasir` and displays the `88px` `NavRail` with `KC` avatar.
- [ ] Navigating across `Kasir`, `Pesanan`, `Menu`, and all 5 `Pengaturan` items performs smooth client-side transitions with correct active `#D1E8E4` pill highlighting.
- [ ] Clicking `Keluar` clears the session and returns to `/masuk`.
- [ ] Visually verify `/masuk` and the protected shell at **`1280×800`** (Landscape) and **`768×1024`** (Portrait) against [pos-web.figcraft](../pos-web.figcraft) (`01. Masuk` & `16. Masuk Portrait`) — zero overflow, crisp M3 Teal palette, `SettingsSidebar` horizontal tab strip below `1024px`, `44px+` touch targets.
