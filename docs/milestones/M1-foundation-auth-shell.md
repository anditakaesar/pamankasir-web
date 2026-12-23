# M1 — Foundation, Prisma Schema, Auth & App Shell

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page 1 (`Design System & Components`), `01. Masuk` (`1280×800`), `16. Masuk (Tablet Portrait)` (`768×1024`)  
> **Target Effort:** ~32–38 work-hours (1 mid-level fullstack dev, ~1 week)  
> **Prerequisite:** None (first milestone)

---

## Objective

Establish the database foundation, design system tokens, reusable UI primitives, Email/Password + Google SSO authentication, and authenticated POS app shell (`NavRail` + `SettingsSidebar`) so Milestones M2–M5 can plug directly into typed Prisma queries, tenant-scoped auth guards, and consistent M3 Teal touch components.

---

## Scope

### In Scope
- Local PostgreSQL 16 via Docker Compose + Prisma ORM schema (Phase 1 + Phase 2-ready) + `Kopi & Co.` seed script.
- Single root layout (`src/app/layout.tsx`, `lang="id"`) fixing the starter's duplicate `<html><body>` layouts.
- Tailwind CSS v4 `@theme` M3 Teal (`#006A60`) tokens and `Inter` + monospace fonts.
- Core UI component library under `src/components/ui/` (`44px+` touch targets).
- Auth.js (NextAuth v5) with Credentials (Email/Password) + Google OAuth, `storeId` + `UserRole` session claims, and tenant-scoped `requireSession()` guard.
- Responsive **`01. Masuk`** (`1280×800` 2-column split) and **`16. Masuk (Tablet Portrait)`** (`768×1024` stacked banner) at `/masuk`.
- Protected app shell (`88px` `NavRail`, `240px` `SettingsSidebar`, store avatar, sign-out) with clean route stubs for `/kasir`, `/pesanan`, `/menu`, and `/pengaturan/*`.

### Out of Scope (Deferred to Later Milestones)
- Interactive POS catalog / cart / variant modal (M2).
- Payment keypad / 58mm print CSS / Order history (M3).
- Menu / Category / Variant / Store / Charge CRUD forms & image uploads (M4–M5).
- Multi-staff invite & RBAC UI (modeled in Prisma now; UI post-MVP).

---

## Sub-Tasks & Work Breakdown

### M1.1 — Infrastructure, Dependencies & Scripts (~4–5h)

#### Dependencies to Install
```bash
bun add prisma @prisma/client next-auth@beta @auth/prisma-adapter bcryptjs zod lucide-react
bun add -d @types/bcryptjs tsx
```

#### Files to Create / Modify
- **[NEW] `docker-compose.yml`**: PostgreSQL 16 Alpine container (`paman_kasir_db`, port `5432`, persistent volume `pgdata`, healthcheck).
- **[NEW] `.env.example`**:
  ```env
  DATABASE_URL="postgresql://postgres:postgres@localhost:5432/paman_kasir?schema=public"
  AUTH_SECRET="replace-with-openssl-rand-base64-32"
  AUTH_GOOGLE_ID=""
  AUTH_GOOGLE_SECRET=""
  NEXT_PUBLIC_APP_URL="http://localhost:3000"
  UPLOAD_DIR="./storage/uploads"
  ```
- **[MODIFY] `package.json`**: Add convenience scripts:
  - `"db:generate": "prisma generate"`
  - `"db:migrate": "prisma migrate dev"`
  - `"db:seed": "bun prisma/seed.ts"`
  - `"db:studio": "prisma studio"`
  - `"db:reset": "prisma migrate reset"`

---

### M1.2 — Prisma Schema & `Kopi & Co.` Seed (~6–8h)

#### Files to Create
- **[NEW] `prisma/schema.prisma`**:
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
    - `User`: `id`, `name`, `email @unique`, `emailVerified`, `image`, `passwordHash`, `role (UserRole @default(OWNER))`, `storeId` (FK → `Store`), Auth.js `accounts[]`, `sessions[]`.
    - `Account`, `Session`, `VerificationToken` (standard Auth.js Prisma Adapter tables).
  - **Catalog Models**:
    - `Category`: `id`, `storeId`, `name`, `iconKey`, `colorTone`, `sortOrder (Int)`, `@@index([storeId, sortOrder])`.
    - `MenuItem`: `id`, `storeId`, `categoryId`, `name`, `description`, `priceIdr (Int)`, `imageUrl`, `isActive (Boolean @default(true))`, `@@index([storeId, isActive])`.
    - `VariantGroup`: `id`, `storeId`, `name`, `selectionRule`, `minSelect (Int)`, `maxSelect (Int?)`, `sortOrder (Int)`.
    - `VariantOption`: `id`, `variantGroupId`, `name`, `priceDeltaIdr (Int @default(0))`, `sortOrder (Int)`.
    - `MenuItemVariantGroup`: join table `(menuItemId, variantGroupId)` with composite PK and `sortOrder`.
  - **Charges & Orders Models**:
    - `AdditionalCharge`: `id`, `storeId`, `name`, `pricingType`, `value (Int)` *(percentage whole number or IDR)*, `autoApply (Boolean)`, `isActive (Boolean)`, `sortOrder (Int)`.
    - `Order`: `id`, `storeId`, `orderNumber` *(e.g. `#ORD-018`)*, `orderType`, `customerName`, `note`, `subtotalIdr (Int)`, `discountIdr (Int @default(0))`, `chargesTotalIdr (Int @default(0))`, `grandTotalIdr (Int)`, `paymentMethod`, `cashReceivedIdr (Int?)`, `changeDueIdr (Int?)`, `status`, `createdById`, `createdAt`, `@@unique([storeId, orderNumber])`, `@@index([storeId, createdAt])`.
    - `OrderItem`: immutable receipt line snapshot (`id`, `orderId`, `menuItemId?`, `itemName`, `unitPriceIdr`, `variantSummary`, `itemNote`, `qty`, `lineTotalIdr`).
    - `OrderCharge`: immutable applied charge snapshot (`id`, `orderId`, `chargeId?`, `chargeName`, `pricingType`, `rateOrValue`, `amountIdr`).
- **[NEW] `src/lib/db.ts`**: Global-cached `PrismaClient` singleton for Next.js dev HMR.
- **[NEW] `prisma/seed.ts`**: Idempotent seed creating:
  - Store: `Kopi & Co.` (`Jl. Senopati No. 45, Jakarta Selatan`, `+62 812-3456-7890`, `lastOrderSeq: 18`, WhatsApp template `Transfer BCA 1234567890...`).
  - Demo owner user: `kasir@kopidanco.id` / `kopidanco123` (`role: OWNER`).
  - 3 Categories: `Kopi` (`#1`), `Teh` (`#2`), `Roti & Kue` (`#3`).
  - 10 Menu items (9 active matching `02. Kasir` + `Cinnamon Roll` inactive matching `07. Daftar Menu`).
  - 3 Variant groups (`Ukuran Gelas`, `Pilihan Susu`, `Tingkat Gula`) + options + attachments.
  - 4 Additional charges (`Pajak (PB1)` 10% auto, `Biaya Layanan` 5% auto, `Biaya Kemasan` Rp 2.000 optional, `Ongkir` open optional).
  - 5 Sample completed orders (`#ORD-014`–`#ORD-018`) matching `06. Pesanan`.

---

### M1.3 — Design System Tokens & UI Primitives (~8–10h)

#### Files to Create / Modify
- **[NEW] `src/app/layout.tsx`**: Single root layout (`<html lang="id">`), loads `Inter` (`--font-inter`) and `JetBrains_Mono` (`--font-mono-receipt`) via `next/font/google`, imports `@/app/globals.css`, renders `<ToastProvider>{children}</ToastProvider>`.
- **[DELETE] `src/app/(app)/layout.tsx`**: Removed so there is no duplicate `<html><body>` root layout.
- **[MODIFY] `src/app/globals.css`**: Replace starter slate/indigo variables with exact M3 Teal light-mode `@theme` tokens from Page 1 of `pos-web.figcraft`:
  - Brand: `--color-primary: #006a60`, `--color-primary-hover: #00574f`, `--color-primary-container: #ccfbf1`, `--color-on-primary-container: #00201c`, `--color-active-pill: #d1e8e4`
  - Surfaces: `--color-canvas: #f6f8f8`, `--color-surface: #ffffff`, `--color-surface-subtle: #f8fafa`, `--color-surface-tonal: #eef2f2`
  - Borders & Text: `--color-border-subtle: #e2e8f0`, `--color-border-strong: #cbd5e1`, `--color-ink-primary: #171d1c`, `--color-ink-secondary: #334155`, `--color-ink-muted: #475569`
  - Status: `--color-success: #15803d`, `--color-success-bg: #dcfce7`, `--color-danger: #ba1a1a`, `--color-danger-bg: #fef2f2`
  - Category accents: Kopi (`#efebe9` / `#5d4037`), Teh (`#dcfce7` / `#15803d`), Roti & Kue (`#fef3c7` / `#b45309`)
- **[NEW] `src/lib/format.ts`**: Shared `formatIdr(amount: number)` (`Rp 35.000`), `getStoreInitials(name: string)` (`KC`), and `cn(...)` class merger utility.
- **[NEW] `src/components/ui/`** (all interactive controls enforce `min-h-11` / `44px+` touch targets):
  - `button.tsx` — variants: `primary`, `outlined`, `tonal`, `destructive`, `ghost`, `icon`
  - `chip.tsx` — selectable chip (`selected` shows `#D1E8E4` + leading check icon)
  - `switch.tsx` — accessible toggle switch (`role="switch"`, `aria-checked`)
  - `input.tsx` — labeled field with optional leading icon / prefix (`Rp`, `%`) / error message
  - `search-input.tsx` — pill search field (`#EEF2F2`) with leading magnifying glass & clear button
  - `badge.tsx` — status pills (`success`, `danger`, `primary`, `neutral`)
  - `qty-stepper.tsx` — `− qty +` stepper (`36px` / `44px` sizes)
  - `modal.tsx` — centered dialog with backdrop scrim, Escape key close, and `44×44` close button
  - `slide-over-drawer.tsx` — right slide-over drawer (`w-[460px]` / `w-[420px]`) with sticky header & footer
  - `toast.tsx` — lightweight toast notifications context

---

### M1.4 — Authentication (Auth.js v5 + `01. Masuk` / `16. Masuk Portrait`) (~8–10h)

#### Files to Create / Modify
- **[NEW] `src/lib/auth.ts`**:
  - Auth.js v5 config using `PrismaAdapter(prisma)` and JWT session strategy (required for Credentials + clean edge compatibility).
  - `Credentials` provider: validates `{ email, password }` via `zod`, verifies `bcryptjs.compare(password, user.passwordHash)`.
  - `Google` provider: enabled when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are configured; `events.createUser` auto-creates a default `Store` and links `storeId` + `role: OWNER` on first Google sign-in.
  - `jwt` & `session` callbacks: expose `session.user.id`, `session.user.storeId`, and `session.user.role`.
  - Custom pages: `{ signIn: "/masuk" }`.
- **[NEW] `src/types/next-auth.d.ts`**: Module augmentation typing `storeId` and `role` on `Session` and `JWT`.
- **[NEW] `src/app/api/auth/[...nextauth]/route.ts`**: Exports `{ GET, POST }` from `handlers`.
- **[NEW] `src/lib/auth-guard.ts`**:
  - `requireSession()`: Server-side helper calling `auth()`, redirecting to `/masuk` if unauthenticated (or throwing `401` in API route helper `requireApiSession()`), returning typed `{ userId, storeId, role, email, name }`.
- **[NEW] `src/app/(auth)/masuk/page.tsx`** + **`src/components/auth/login-form.tsx`**:
  - Matches **`01. Masuk`** (`lg:` 2-column split: `560px` Deep Teal `#006A60` hero panel with Paman Kasir mark, tagline, 3 highlight cards, footer + centered `448px` login card) and **`16. Masuk (Tablet Portrait)`** (`< lg`: stacked Deep Teal hero banner with 3 highlight pills + centered `480px` login card).
  - Working Email/Password submit (`signIn("credentials", ...)`), Indonesian error messages (`Email atau kata sandi tidak sesuai`), password visibility toggle, "Tetap masuk di perangkat kasir ini" checkbox, and conditional `Lanjutkan dengan Google` button (`signIn("google", { callbackUrl: "/kasir" })`).
- **[MODIFY] `src/app/(app)/page.tsx`** (or root `src/app/page.tsx`): Redirects authenticated users to `/kasir` and unauthenticated users to `/masuk`.

---

### M1.5 — Authenticated App Shell (`NavRail` & `SettingsSidebar`) + Route Stubs (~6–7h)

#### Files to Create / Modify
- **[NEW] `src/components/layout/nav-rail.tsx`**:
  - Fixed `88px` left vertical rail matching Page 1 `NavRail`:
    - Top: Paman Kasir `#006A60` badge + label.
    - Center nav items with active `#D1E8E4` pill (`usePathname()`): `Kasir` (`/kasir`), `Pesanan` (`/pesanan`), `Menu` (`/menu`), `Pengaturan` (`/pengaturan/profil-toko`).
    - Bottom: Store initials avatar (`KC` from active store name) + `Keluar` button invoking server action `signOut({ redirectTo: "/masuk" })`.
- **[NEW] `src/components/layout/settings-sidebar.tsx`**:
  - `240px` left secondary sidebar matching Page 1 `SettingsSidebar` for `/pengaturan/*`:
    - `Profil Toko` (`/pengaturan/profil-toko`)
    - `Biaya Tambahan` (`/pengaturan/biaya-tambahan`)
    - `Printer 58mm` (`/pengaturan/printer`)
    - `Template WhatsApp` (`/pengaturan/whatsapp`)
    - `Bahasa & Legal` (`/pengaturan/bahasa-legal`)
    - Footer: `Paman Kasir v1.6.0` + active store name & `Lisensi AGPLv3`.
- **[MODIFY] `src/app/(protected)/layout.tsx`**:
  - Calls `requireSession()`, fetches active `Store` name for avatar/context, renders `flex h-dvh overflow-hidden bg-canvas` with `<NavRail />` and `<main className="flex-1 overflow-hidden">{children}</main>` (no duplicate `<html><body>`).
- **[NEW] `src/app/(protected)/pengaturan/layout.tsx`**: Renders `<SettingsSidebar />` alongside settings pages.
- **[NEW] Clean Route Stubs** (verifies full navigation shell immediately):
  - `src/app/(protected)/kasir/page.tsx` (replaces starter `/sales`; keep `/sales` redirecting to `/kasir`)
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
- [ ] `docker compose up -d` starts PostgreSQL cleanly and `bun run db:migrate && bun run db:seed` completes with zero errors (and re-running `bun run db:seed` is idempotent).
- [ ] `bun run typecheck` (`tsc --noEmit`) passes with 0 errors.
- [ ] `bun run lint` (`eslint`) passes with 0 errors.
- [ ] `bun run format:check` (`prettier --check .`) passes.
- [ ] `bun run build` produces a clean Next.js production build.

### Manual & Visual Verification
- [ ] Visiting `/kasir`, `/pesanan`, `/menu`, or `/pengaturan` while logged out redirects immediately to `/masuk`.
- [ ] Invalid credentials show a clear Bahasa Indonesia error message without full-page crash.
- [ ] Logging in with seeded `kasir@kopidanco.id` / `kopidanco123` redirects to `/kasir` and displays the `88px` `NavRail` with `KC` avatar.
- [ ] Navigating across `Kasir`, `Pesanan`, `Menu`, and all 5 `Pengaturan` sidebar items performs smooth client-side transitions (zero hard reloads) with correct active pill highlighting.
- [ ] Clicking `Keluar` clears the session and returns to `/masuk`.
- [ ] Visually verify `/masuk` and the protected shell at **`1280×800`** (Landscape) and **`768×1024`** (Portrait) against [pos-web.figcraft](../pos-web.figcraft) (`01. Masuk` & `16. Masuk Portrait`) — zero overflow, crisp M3 Teal palette, `44px+` touch targets.
