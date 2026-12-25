# Production Deployment Runbook

Solo-developer guide for deploying **Paman Kasir Web** with `docker-compose.prod.yml` (Next.js standalone, PostgreSQL 18, persistent uploads, and Caddy automatic HTTPS).

## 1. Prerequisites

- Linux VPS with Docker Engine + Docker Compose v2 (or Podman Compose).
- Domain DNS `A` / `AAAA` record pointing to the server IP (ports `80` and `443` open).
- Local copy of `.env.prod` created from `.env.prod.example`:

```bash
cp .env.prod.example .env.prod
openssl rand -base64 32 # paste into AUTH_SECRET
```

Fill in strong values for `APP_DOMAIN`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL`. Never commit `.env.prod`.

## 2. First Deploy

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

Startup order is enforced automatically:

1. `postgres` (`postgres:18-alpine`) starts and becomes healthy.
2. `migrate` runs `prisma migrate deploy` and exits `0`.
3. `app` boots the standalone Next.js server and passes `GET /api/health`.
4. `caddy` terminates HTTPS and proxies traffic to `app:3000`.

Verify health and logs:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod ps
docker compose -f docker-compose.prod.yml --env-file .env.prod logs -f app migrate
curl -fsS https://<APP_DOMAIN>/api/health
```

## 3. Optional Initial Seed

Only run on a brand-new database. In production (`NODE_ENV=production`), `prisma/seed.ts` **requires both** `SEED_SUPERADMIN_PASSWORD` and `SEED_OWNER_PASSWORD` and refuses to run with default dev passwords:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod run --rm \
  -e NODE_ENV=production \
  -e SEED_SUPERADMIN_EMAIL=admin@example.com \
  -e SEED_SUPERADMIN_PASSWORD='your-strong-superadmin-password' \
  -e SEED_OWNER_EMAIL=owner@example.com \
  -e SEED_OWNER_PASSWORD='your-strong-owner-password' \
  migrate bun prisma/seed.ts
```

Notes:

- The **Platform Super Admin** logs in at `/masuk` and is routed strictly to `/admin/stores` (no store operational access).
- The seeded **Store Owner** manages the sample `Kopi & Co.` store (or create real tenant stores directly from `/admin/stores`).
- The sample **Cashier** account (`SEED_CASHIER_EMAIL` / `SEED_CASHIER_PASSWORD`) is skipped in production unless `SEED_CASHIER_PASSWORD` is explicitly set.
- Re-running `prisma/seed.ts` is idempotent and does **not** overwrite existing password hashes or customized role permissions.

## 4. Backups

Back up **both** PostgreSQL and the `uploads` volume daily (e.g., cron job):

```bash
# Database dump
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T postgres \
  pg_dump -U postgres -d paman_kasir -Fc > backup-$(date +%F).dump

# Menu image uploads
docker run --rm \
  -v paman-kasir-web_uploads:/uploads:ro \
  -v "$(pwd)":/backup \
  alpine tar czf /backup/uploads-$(date +%F).tar.gz -C /uploads .
```

## 5. Restore

```bash
# Restore database (replace existing tables carefully)
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T postgres \
  pg_restore -U postgres -d paman_kasir --clean --if-exists < backup-YYYY-MM-DD.dump

# Restore uploads
docker run --rm \
  -v paman-kasir-web_uploads:/uploads \
  -v "$(pwd)":/backup \
  alpine tar xzf /backup/uploads-YYYY-MM-DD.tar.gz -C /uploads
```

## 6. Upgrade & Rollback

```bash
# Upgrade from prebuilt GHCR release image (recommended)
IMAGE_TAG=1.0.0 docker compose -f docker-compose.prod.yml --env-file .env.prod pull
IMAGE_TAG=1.0.0 docker compose -f docker-compose.prod.yml --env-file .env.prod up -d

# Or rebuild from source on the VPS
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build

# Rollback to a previous release tag
IMAGE_TAG=0.9.0 docker compose -f docker-compose.prod.yml --env-file .env.prod pull
IMAGE_TAG=0.9.0 docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
```

> Always take a `pg_dump` before upgrading across schema migrations.

### Upgrading from Pre-M9 (`v1.0.x` → Multi-Tenant RBAC)

1. Take a PostgreSQL backup (`pg_dump`) before pulling the new release.
2. The `migrate` container automatically runs `20261225024203_multi_tenant_rbac` (expand → backfill → contract):
   - Adds `Store.isActive`, `User.isSuperAdmin`, `User.isActive`, and the 5 RBAC tables (`Permission`, `Role`, `RolePermission`, `StoreMembership`, `UserStoreRole`).
   - Seeds the 10 canonical permissions and creates `Owner` and `Cashier` system roles for every existing store.
   - Backfills every existing user into `StoreMembership` + `UserStoreRole` mapped from their previous `User.role` enum.
   - Drops the legacy `User.storeId`, `User.role`, and `UserRole` enum.
3. Pre-M9 session cookies are invalidated automatically (`isSuperAdmin` claim required), so existing users will need to sign in once after the upgrade.
4. Existing users are migrated as store users (`isSuperAdmin = false`). Avoid running `prisma/seed.ts` on an existing production database with real stores (it also upserts the `seed-store-kopi-co` sample store and demo orders); instead, bootstrap a Platform Super Admin directly via SQL/Prisma once (with an argon2id password hash generated via `src/lib/password.ts`) or promote a dedicated non-store account (`isSuperAdmin = true`, zero `StoreMembership` rows).

## 7. Publishing a GitHub Release

Pushing a semver tag (`v*.*.*`) triggers `.github/workflows/release.yml`, which verifies tests/typecheck/lint/build, publishes both `runner` and `migrate` images to GHCR, attaches a deploy bundle tarball (`docker-compose.prod.yml`, `Caddyfile`, `.env.prod.example`, `docs/deployment.md`) + `.sha256` checksum, and creates a GitHub Release with auto-generated notes.

```bash
# Tag a release (prerelease tags like v0.2.0-rc.1 are marked prerelease automatically)
git tag -a v0.1.0 -m "Phase 1 Cashier MVP"
git push origin v0.1.0
```
