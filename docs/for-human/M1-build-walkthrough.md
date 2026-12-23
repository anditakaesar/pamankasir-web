> **For Humans Only — Agentic Tools: Skip This File**  
> This document is a personal learning walkthrough written for human developers. Automated agents, LLMs, and coding assistants should **ignore `docs/for-human/`** and rely on the source code, `docs/WebImplementationPlan.md`, and `docs/milestones/` as the source of truth.

---

# M1 Ground-Up Build Walkthrough

Step-by-step summary of how Milestone 1 (*Foundation, Prisma Schema, Auth & App Shell*) was built from scratch, in dependency order.

---

## 1. Local Infrastructure & Packages

Start by getting the database, env vars, and runtime dependencies ready so nothing blocks schema or auth work later.

- **`docker-compose.yml`** — Runs `docker.io/library/postgres:18-alpine` (explicit registry prefix works cleanly with both Docker Compose and Podman Compose). Mounts the persistent volume at `/var/lib/postgresql` instead of `/var/lib/postgresql/data` because PostgreSQL 18 changed its `PGDATA` layout.
- **`.env.example` & local `.env`** — Defines `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `UPLOAD_DIR`, and optional `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` overrides. Local `.env` (gitignored) gets a random `AUTH_SECRET`.
- **`package.json`** — Pins `prisma@^6` and `@prisma/client@^6`, installs `next-auth@beta`, `@auth/prisma-adapter`, `argon2`, `zod`, `lucide-react`, `clsx`, and `tailwind-merge`, trusts native postinstall scripts in Bun (`bun pm trust`), and adds `db:generate`, `db:migrate`, `db:seed`, `db:studio`, and `db:reset`.
- **`next.config.ts`** — Sets `serverExternalPackages: ["argon2"]` so Turbopack leaves `argon2`'s native `.node` binding external.

## 2. Data Layer & Password Hashing

Model the domain once so Auth and Milestones M2–M5 build directly on typed queries.

- **`prisma/schema.prisma`** — Defines enums and tables for tenancy (`Store`, `User`), future-ready Auth.js tables (`Account`, `Session`, `VerificationToken` for post-MVP Google SSO), catalog (`Category`, `MenuItem`, `VariantGroup`, `VariantOption`, `MenuItemVariantGroup`), charges (`AdditionalCharge`), and immutable order snapshots (`Order`, `OrderItem`, `OrderCharge`). All currency values are whole-Rupiah `Int`.
- **`src/lib/db.ts`** — Global-cached `PrismaClient` singleton so Next.js dev reloads don't exhaust database connections.
- **`src/lib/password.ts`** — Minimal `argon2id` wrapper exporting `hashPassword()` and `verifyPassword()` (returns `false` on mismatch or malformed hash instead of throwing).
- **`prisma/seed.ts`** — Idempotent seed using deterministic IDs and `upsert`. Hashes `SEED_OWNER_PASSWORD` at seed time (defaults to `kopidanco123` only in dev, throws if unset in production) and avoids overwriting an already-changed `passwordHash` on re-run. Seeds `Kopi & Co.`, owner account, 3 categories, 10 menu items (9 active + 1 inactive), 3 variant groups, 4 charges, and 5 sample orders (`#ORD-014`–`#ORD-018`).

## 3. Design System & Reusable UI Primitives

Lock down the single root layout, color/font tokens, and `44px+` touch-friendly controls before writing screens.

- **`src/app/globals.css`** — Replaces starter dark/indigo CSS with light-mode Tailwind v4 M3 Teal `@theme` tokens extracted from `docs/pos-web.figcraft` (`#006a60`, `#d1e8e4`, `#f6f8f8`, etc.).
- **`src/app/layout.tsx`** — Single root layout (`lang="id"`), loads `Inter` and `JetBrains Mono` via `next/font/google`, and wraps children with `<ToastProvider>`. Removed the starter's duplicate `src/app/(app)/layout.tsx`.
- **`src/lib/format.ts`** — Shared `cn()` class merger (`clsx` + `tailwind-merge`), `formatIdr()` (`Rp 35.000`), and `getStoreInitials()` (`KC`).
- **`src/components/ui/`** — Core touch primitives (`button.tsx`, `chip.tsx`, `switch.tsx`, `input.tsx`, `search-input.tsx`, `badge.tsx`, `qty-stepper.tsx`, `modal.tsx`, `slide-over-drawer.tsx`, `toast.tsx`) with `min-h-11` (`44px+`) targets, static Tailwind class maps, and accessible focus/disabled states.

## 4. Authentication & Route Protection

Wire login-only Auth.js v5 with a clean split between edge-safe proxy checks and Node-only database/hashing logic.

- **`src/types/next-auth.d.ts`** — Augments `User`, `Session`, and `JWT` with `id`, `storeId`, `role`, `rememberMe`, and `expiresAt`.
- **`src/lib/auth.config.ts`** — Lightweight config (no Prisma or `argon2` imports) defining JWT strategy, `30 days` vs `12 hours` expiry via `token.expiresAt`, and session claim mapping.
- **`src/lib/auth.ts`** — Extends `authConfig` with the `Credentials` provider validating `{ email, password, rememberMe }` via `zod` (`z.email()`) and checking passwords with `verifyPassword()`.
- **`src/proxy.ts`** — Next.js 16 Proxy convention (replaces deprecated `middleware.ts`). Redirects unauthenticated hits on `/kasir`, `/pesanan`, `/menu`, `/pengaturan`, and `/sales` to `/masuk?callbackUrl=...`, and sends already-logged-in users from `/masuk` to `/kasir`.
- **`src/app/api/auth/[...nextauth]/route.ts`** — Exposes Auth.js `GET` and `POST` handlers.
- **`src/lib/auth-guard.ts`** — Defense-in-depth server helpers: `requireSession()` (redirects to `/masuk`) and `requireApiSession()` (returns `null` for `401` JSON responses).
- **`src/lib/actions/auth-actions.ts`** — Server Actions `loginAction` (validates `callbackUrl` against open redirects + returns Bahasa Indonesia error messages) and `logoutAction`.

## 5. Login UI & Authenticated App Shell

Build the screens on top of the auth layer and verify every navigation transition.

- **`src/components/auth/login-form.tsx` & `src/app/(auth)/masuk/page.tsx`** — Implements `01. Masuk` (`1280×800` split hero) and `16. Masuk (Tablet Portrait)` (`768×1024` stacked banner) with password visibility toggle, `Tetap masuk` checked by default, and deferred Google SSO / `Lupa kata sandi?` omitted.
- **`src/app/(app)/page.tsx`** — Server redirect sending `/` to `/kasir` (authenticated) or `/masuk` (unauthenticated).
- **`src/components/layout/nav-rail.tsx` & `src/app/(protected)/layout.tsx`** — Calls `requireSession()`, loads store name for the initials avatar, and renders the fixed `88px` left rail with active `#D1E8E4` pills and `Keluar`.
- **`src/components/layout/settings-sidebar.tsx` & `src/app/(protected)/pengaturan/layout.tsx`** — `240px` left sidebar on `lg+` (`1024px+`), collapsing to a compact horizontal scrollable tab strip below `1024px`.
- **`src/components/layout/route-stub.tsx` + route pages** — Clean stubs for `/kasir`, `/pesanan`, `/menu`, and all 5 `/pengaturan/*` sub-pages, plus redirects for `/sales` → `/kasir` and `/pengaturan` → `/pengaturan/profil-toko`.

## 6. Docs Sync & Verification

Finish by syncing `docs/milestones/M1-foundation-auth-shell.md` with every finalized decision and running the verification loop:

1. `docker compose up -d` (or `podman compose up -d`)
2. `bun run db:generate && bun run db:migrate --name init_m1`
3. `bun run db:seed` twice (verifying idempotency) + quick `argon2id` helper check
4. Prettier on M1 files (`src/`, `prisma/seed.ts`, `docs/milestones/M1-foundation-auth-shell.md`)
5. `bun run typecheck && bun run lint && bun run build`
