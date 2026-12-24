> **For Humans Only — Agentic Tools: Skip This File**  
> This document is a personal learning walkthrough written for human developers. Automated agents, LLMs, and coding assistants should **ignore `docs/for-human/`** and rely on the source code, `docs/WebImplementationPlan.md`, and `docs/milestones/` as the source of truth.

---

# M5 Ground-Up Build Walkthrough

Step-by-step summary of how Milestone 5 (*Settings Core, Tablet QA & Production Deploy*) and the tag-triggered GitHub Release workflow were built, completing **Phase 1 — Cashier MVP**.

---

## 1. Settings Domain Layer & Helpers

Centralize store profile and additional charge validation, DTOs, queries, and the 32-column thermal calibration test receipt before wiring routes or UI.

- **`src/lib/settings/types.ts`** — DTO interfaces for `StoreProfileDto`, `AdditionalChargeAdminDto` (including `orderChargeCount`), and `ChargesAdminData`.
- **`src/lib/settings/schemas.ts`** — Shared `zod` schemas and helpers:
  - `updateStoreProfileSchema` requiring `name` (min 2), `address` (min 5), and `phone` (min 6).
  - `upsertChargeSchema`, `patchChargeSchema`, and `normalizeChargeRules()` (`PERCENTAGE` bounded `0..100`, `FIXED` non-negative integer, `OPEN` forced to `value = 0` and `autoApply = false`).
  - `getChargeTypeLabel()` and `formatChargeAdminSubtitle()` (`Persentase • 10% dari subtotal • Otomatis`, etc.).
- **`src/lib/settings/queries.ts`** — Tenant-scoped Prisma loaders (`getStoreProfile`, `getChargesAdminData`) and `toChargeAdminDto()` mapper ordered by `[{ sortOrder: "asc" }, { createdAt: "asc" }]`.
- **`src/lib/settings/test-print.ts`** — Builds the 58mm test receipt reusing M3's `centerLine`, `repeatChar`, `twoColLine`, `wrapLines`, `RECEIPT_COLS`, and `formatWibReceiptDateTime`. Prints the store header, `*** UJI CETAK 58MM ***`, exact 32-char ruler (`12345678901234567890123456789012`), sample alignment rows, and footer.

## 2. Tenant-Scoped API Route Handlers

Follow the same convention as M3/M4: `requireApiSession()` (`401`), `zod` validation (`400`), `storeId` scoping (`404` for missing/foreign IDs), Bahasa Indonesia error messages, and targeted `revalidatePath` calls.

- **`src/app/api/store/profile/route.ts`** (`GET`, `PATCH`) — Updates `Store` name, address, and phone, then calls `revalidatePath("/", "layout")` so `NavRail` initials, `/kasir` header, settings sidebar footer, and 58mm receipt headers update immediately.
- **`src/app/api/charges/route.ts`** (`GET`, `POST`) — Auto-appends new charges at `max(sortOrder) + 1` inside `prisma.$transaction` and revalidates `/kasir` and `/pengaturan/biaya-tambahan`.
- **`src/app/api/charges/[id]/route.ts`** (`PATCH`, `DELETE`) — Supports partial `{ isActive }` toggles and full edits (enforcing `OPEN` invariants). Blocks `DELETE` with **`409 Conflict`** if past `OrderCharge` rows reference the charge (`"Biaya tambahan masih tercatat pada X transaksi. Nonaktifkan saja agar tidak muncul di Kasir."`).
- **`src/app/api/health/route.ts`** (`GET`) — Lightweight unauthenticated healthcheck executing `SELECT 1` for Docker/Caddy readiness (`200 ok` / `503 error`).

## 3. Core Settings Screens (`11`–`13`)

- **`11. Profil Toko`** (`src/app/(protected)/pengaturan/profil-toko/page.tsx` & `src/components/settings/store-profile-workspace.tsx`) — Two-column layout with the store form (`Nama Toko`, multiline `Alamat Toko`, `No. Telepon / WhatsApp Toko`, `Batal` revert, `Simpan Toko`) on the left and live `344px` previews on the right: **Pratinjau Header Kasir** and **Pratinjau Header Struk 58mm** calling M3's `formatThermalReceipt()` on edited state with a fixed sample timestamp for clean SSR hydration.
- **`12. Biaya Tambahan`** (`src/app/(protected)/pengaturan/biaya-tambahan/page.tsx`, `src/components/settings/charges-workspace.tsx`, & `src/components/settings/edit-charge-drawer.tsx`) — Searchable charge cards with type-tinted icons (`Percent` teal, `Package` amber, `Truck` neutral) and **no per-card delete buttons** (delete lives in the drawer header). `EditChargeDrawer` uses a keyed inner form component with `Persentase (%)` / `Nominal Tetap (Rp)` / `Nominal Bebas (Rp)` chips, dynamic `%`/`Rp` input or info card, dual `Terapkan Otomatis` (disabled when `OPEN`) + `Aktif` switch cards, and a blocked delete modal offering **`Nonaktifkan Saja`** when historical orders reference the charge.
- **`13. Printer 58mm` (Phase 1 Browser Print)** (`src/app/(protected)/pengaturan/printer/page.tsx` & `src/components/settings/printer-browser-workspace.tsx`) — Active Browser 58mm card with **`Cetak Uji`** rendering the test strip into `createPortal(<div data-print-receipt>, document.body)` and triggering `window.print()`, paired with a Chrome/Safari print checklist, live `248px` monochrome calibration preview, and a Phase 2 (M8) Web Bluetooth / WebUSB roadmap card.

## 4. Error/Loading Boundaries & Standalone Production Deploy

- **`next.config.ts`** — Adds `output: "standalone"` alongside `serverExternalPackages: ["argon2", "sharp"]`.
- **`src/app/(protected)/loading.tsx` & `src/app/(protected)/error.tsx`** — Shared M3 Teal loading skeleton and Bahasa Indonesia error recovery (`Terjadi kesalahan` + `Coba Lagi` + link back to `/kasir`).
- **`Dockerfile` & `.dockerignore`** — Multi-stage build using explicit `docker.io/` registry prefixes (required for Podman as well as Docker):
  - `deps`: `docker.io/oven/bun:1-slim` (`bun install --frozen-lockfile`)
  - `builder`: `bun run db:generate && bun run build`
  - `migrate`: one-shot stage with `prisma/`, `package.json`, and `src/lib/password.ts` running `bunx prisma migrate deploy`
  - `runner`: `docker.io/library/node:22-bookworm-slim` (glibc compatibility for `argon2` and `sharp`), non-root `nextjs` user owning `/app/uploads`, running `node server.js`.
- **`Caddyfile`, `docker-compose.prod.yml`, `.env.prod.example`, & `docs/deployment.md`** — Stacks `postgres:18-alpine` (volume at `/var/lib/postgresql`, matching dev), one-shot `migrate` (`service_completed_successfully`), `app` (`/api/health` check + persistent `uploads` volume), and `caddy:2-alpine` (auto-HTTPS on `80/443`). `.gitignore` adds `!.env.prod.example` so the template stays tracked.

## 5. Tag-Triggered GitHub Release Pipeline

- **`.github/workflows/release.yml`** — Triggers on semver git tags (`v*.*.*`) with `contents: write` and `packages: write`:
  1. **`verify`**: Bun `1.4.5` frozen install → `db:generate` → `bun test` → `typecheck` → `lint` → `build`.
  2. **`publish-images`** (matrix: `runner`, `migrate`): builds and pushes `ghcr.io/anditakaesar/pamankasir-web` and `ghcr.io/anditakaesar/pamankasir-web-migrate` with GHA caching, tagging `<version>`, `<major>.<minor>`, and `latest` (skipped on prerelease tags containing `-`).
  3. **`github-release`**: packages `pamankasir-web-<tag>-deploy.tar.gz` (`docker-compose.prod.yml`, `Caddyfile`, `.env.prod.example`, `docs/deployment.md`) + `.sha256` checksum and creates the GitHub Release with auto-generated release notes and copy-paste VPS pull/deploy commands (built via `printf` so YAML indentation never turns Markdown into code blocks).
- **`docker-compose.prod.yml`** — Includes `image:` defaults pointing to GHCR parameterized by `IMAGE_TAG` while keeping `build:` so operators can either `pull` prebuilt release images or `--build` from source.

## 6. Tests & Verification

- **`src/lib/settings/__tests__/settings-schemas.test.ts`** — Covers `updateStoreProfileSchema` min-length validation, `PERCENTAGE` `0..100` bounds, `OPEN` rule normalization, admin subtitle formatting, and exact 32-column test receipt line bounds.
- **Gotchas caught & fixed during verification**:
  - `docker build` via Podman rejected short-name base images (`oven/bun:1-slim`, `node:22-bookworm-slim`) → switched all `FROM` lines in `Dockerfile` to explicit `docker.io/...` prefixes.
  - `cat <<EOF` inside indented YAML in `release.yml` would have indented generated Markdown into code blocks → switched to `printf '%s\n' ...`.
  - `.env.prod.example` was initially hidden by `.env*` in `.gitignore` → added `!.env.prod.example`.
- **Verification commands run**:
  1. `bun test` — **48 pass, 0 fail** (255 assertions across 7 files)
  2. `bun run typecheck` — 0 errors
  3. `bun run lint` — 0 errors, 0 warnings
  4. `bun run build` (`output: "standalone"`) — succeeded cleanly
  5. `docker build -t paman-kasir-web:phase1 .` (Podman) — succeeded
  6. `bunx prettier --check` on M5 + workflow files — clean
