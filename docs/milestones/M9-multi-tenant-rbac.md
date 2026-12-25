# M9 — Multi-Tenant SaaS & Store-Scoped RBAC

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Target Effort:** ~40–56 work-hours (1 fullstack dev, ~1.5–2 weeks across 4 phases)  
> **Prerequisite:** [M1](M1-foundation-auth-shell.md)–[M6](M6-list-view-whatsapp-i18n-legal.md)

---

## Objective

Evolve Paman Kasir Web from a single-store, single-role-enum POS into a **multi-tenant SaaS application with store-scoped, multi-role RBAC**:
- A **Platform Super Admin** manages only the **Store, User, and Role** domains (`/admin/*`) — provisioning new stores with at least one initial Owner — without access to store operational data (POS, orders, menu, or store settings).
- Each **Store Owner** can run sales themselves on Day 1 (the default `Owner` role includes all store permissions), and later onboard staff (`name`, `email`, `password`) and configure custom store roles & permissions under `/pengaturan`.
- Every non-super-admin account (both Owners and Staff) is strictly scoped to **a single store**, eliminating cross-store session/tab-switching hazards while keeping the schema ready for future multi-store memberships if ever needed.

---

## Architectural Rules & Invariants

> [!IMPORTANT]
> **Two-Tier Authorization Boundary:**
> 1. **Platform Tier (`User.isSuperAdmin`):** Lives on `User`, outside store RBAC. Super Admins authenticate into `/admin/*` and `/api/admin/*` only; they have **zero** `StoreMembership` rows and cannot access `/kasir`, `/pesanan`, `/menu`, `/pengaturan`, or store operational APIs.
> 2. **Store Tier (5-table RBAC):** `permissions`, `roles`, `role_permissions`, `store_memberships`, `user_store_roles`. Every store user has **at most 1** `StoreMembership` (`@@unique([userId])`).

1. **Cross-Store FK Integrity:** `UserStoreRole` uses composite foreign keys referencing `StoreMembership(storeId, userId)` and `Role(storeId, id)`. PostgreSQL prevents assigning a role from Store B to a user in Store A, and removing a membership automatically cascades to `UserStoreRole`.
2. **Last-Owner Protection:** Every store must retain **at least 1 active Owner** (`Role.systemKey = "OWNER"` with `StoreMembership.isActive = true` and `User.isActive = true`). Service-layer mutations must reject removing the `Owner` role, deactivating the membership, or deactivating the user if they are the store's last active Owner.
3. **System Role Protection:** Seeded system roles (`isSystem = true`, e.g., `OWNER`, `CASHIER`) cannot be deleted. The `OWNER` system role cannot have `members:manage` or `roles:manage` stripped.
4. **Live DB Permission Resolution:** Do **not** cache permissions inside the 30-day NextAuth JWT. Resolve active membership and effective permissions from PostgreSQL on each request (deduplicated per RSC request with `React.cache()`) so role changes and account deactivations take effect immediately.
5. **Low-Friction Onboarding:** Creating an Owner (by Super Admin) or Staff member (by Store Owner) requires only `name`, `email`, and `password` (hashed via `argon2`), with no SMTP or email-invite flow required.

---

## Scope

### In Scope
- 5 new Prisma models (`Permission`, `Role`, `RolePermission`, `StoreMembership`, `UserStoreRole`) + `User.isSuperAdmin` and `User.isActive`.
- Safe expand → backfill → contract Prisma migration preserving existing stores and users, plus updated `prisma/seed.ts`.
- Request-time RBAC guard library (`src/lib/rbac/`) and updated `auth.ts`, `auth.config.ts`, `proxy.ts`, and `auth-guard.ts`.
- Permission enforcement across all existing pages (`/(protected)/*`), API routes (`/api/*`), and navigation/action controls (including `menu:toggle_status` for sold-out toggles).
- **Super Admin Console** (`/admin/stores`, `/admin/users`, `/admin/roles`) and `/api/admin/*` endpoints.
- **Store Team & Roles Settings** (`/pengaturan/pengguna`, `/pengaturan/peran`) and `/api/store/members*`, `/api/store/roles*` endpoints.
- Full ID/EN i18n coverage (`messages-id.ts` & `messages-en.ts`) for all new screens and error messages.

### Out of Scope
- Self-service public store signup, billing/subscriptions, or email verification/invite links.
- Multi-store switching for a single user account (each owner/staff account belongs to 1 store; managing another store uses a separate account).
- Super Admin store impersonation or operational access to POS/orders/menu.
- Field-level permissions inside edit drawers (e.g. separate permissions for editing item price vs. item name).

---

## Data Model & Permission Catalog

### Schema Additions (`prisma/schema.prisma`)

```prisma
model User {
  id            String            @id @default(cuid())
  name          String?
  email         String            @unique
  emailVerified DateTime?
  image         String?
  passwordHash  String?
  isSuperAdmin  Boolean           @default(false)
  isActive      Boolean           @default(true)
  accounts      Account[]
  sessions      Session[]
  membership    StoreMembership?
  orders        Order[]
  createdAt     DateTime          @default(now())
  updatedAt     DateTime          @updatedAt
}

model Permission {
  id     String           @id @default(cuid())
  code   String           @unique
  name   String
  module String
  roles  RolePermission[]
}

model Role {
  id          String           @id @default(cuid())
  storeId     String
  name        String
  isSystem    Boolean          @default(false)
  systemKey   String?          // "OWNER" | "CASHIER" | null
  createdAt   DateTime         @default(now())
  updatedAt   DateTime         @updatedAt
  store       Store            @relation(fields: [storeId], references: [id], onDelete: Cascade)
  permissions RolePermission[]
  userRoles   UserStoreRole[]

  @@unique([storeId, id])
  @@unique([storeId, name])
  @@unique([storeId, systemKey])
  @@index([storeId])
}

model RolePermission {
  roleId       String
  permissionId String
  role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
  @@index([permissionId])
}

model StoreMembership {
  storeId   String
  userId    String          @unique
  isActive  Boolean         @default(true)
  createdAt DateTime        @default(now())
  store     Store           @relation(fields: [storeId], references: [id], onDelete: Cascade)
  user      User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  roles     UserStoreRole[]

  @@id([storeId, userId])
  @@index([storeId])
}

model UserStoreRole {
  storeId    String
  userId     String
  roleId     String
  membership StoreMembership @relation(fields: [storeId, userId], references: [storeId, userId], onDelete: Cascade)
  role       Role            @relation(fields: [storeId, roleId], references: [storeId, id], onDelete: Cascade)

  @@id([storeId, userId, roleId])
  @@index([storeId, roleId])
}
```

### Canonical Permission Catalog (10 Permissions)

| Module | Permission Code | Default `Owner` | Default `Cashier` | Scope |
| --- | --- | :---: | :---: | --- |
| **Kasir** | `pos:access` | ✅ | ✅ | `/kasir`, `/kasir/pembayaran`, `POST /api/orders` |
| **Pesanan** | `orders:read` | ✅ | ✅ | `/pesanan`, `GET /api/orders` |
| **Menu** | `menu:read` | ✅ | ✅ | View `/menu`, `/menu/kategori`, `/menu/varian`, `GET /api/menu-items*`, `GET /api/categories*`, `GET /api/variants*` |
| **Menu** | `menu:toggle_status` | ✅ | ✅ | Toggle menu item active / sold-out (`isActive`) |
| **Menu** | `menu:manage` | ✅ | ❌ | Create/edit/delete menu items, categories, variants, and upload images |
| **Pengaturan** | `settings:printer` | ✅ | ✅ | `/pengaturan/printer`, `GET/PATCH /api/store/print-mode` |
| **Pengaturan** | `settings:charges` | ✅ | ❌ | `/pengaturan/biaya-tambahan`, `/api/charges*` |
| **Pengaturan** | `settings:store` | ✅ | ❌ | `/pengaturan/profil-toko`, `/pengaturan/whatsapp`, `/pengaturan/bahasa-legal`, `/api/store/profile`, `/api/store/whatsapp`, `/api/store/language` |
| **Tim & Peran** | `members:manage` | ✅ | ❌ | `/pengaturan/pengguna`, `/api/store/members*` |
| **Tim & Peran** | `roles:manage` | ✅ | ❌ | `/pengaturan/peran`, `/api/store/roles*` |

*(Future permissions such as `orders:void` or `sales:read` can be appended to the catalog when those features are implemented.)*

---

## Sub-Tasks & Work Breakdown

### M9.1 — Schema, Backfill Migration & Seed (~8–10h)

#### Files to Create / Modify
- **[NEW] `src/lib/rbac/permissions.ts`**:
  - Canonical `PERMISSIONS` constant array (`code`, `name`, `module`), `PermissionCode` union type, `DEFAULT_OWNER_PERMISSIONS`, and `DEFAULT_CASHIER_PERMISSIONS`.
  - Helper `seedStoreDefaultRoles(tx, storeId)` to atomically create `Owner` and `Cashier` system roles with their default `RolePermission` mappings whenever a store is created.
- **[MODIFY] `prisma/schema.prisma`**:
  - Add `Permission`, `Role`, `RolePermission`, `StoreMembership`, `UserStoreRole`.
  - Add `isSuperAdmin` and `isActive` to `User`; add `roles` and `memberships` relations on `Store`.
  - Remove `User.storeId`, `User.role`, and `enum UserRole` after data backfill.
- **[NEW] `prisma/migrations/<timestamp>_multi_tenant_rbac/migration.sql`**:
  - Expand → Backfill → Contract SQL inside the migration:
    1. Create the 5 tables and add `User.isSuperAdmin`, `User.isActive`.
    2. Seed the 10 canonical `Permission` rows.
    3. For every existing `Store`, create default `OWNER` and `CASHIER` roles + `RolePermission` rows.
    4. For every existing `User`, insert `StoreMembership(storeId, userId)` and `UserStoreRole` mapped from their previous `User.role`.
    5. Drop `User.storeId`, `User.role`, and `UserRole` enum.
- **[MODIFY] `prisma/seed.ts`**:
  - Upsert all 10 canonical `Permission` rows.
  - Seed a Platform Super Admin (`SEED_SUPERADMIN_EMAIL` / `SEED_SUPERADMIN_PASSWORD`, dev defaults e.g. `admin@pamankasir.id` / `admin123`, mandatory env password in production).
  - Seed `Kopi & Co.` with default `Owner` and `Cashier` roles, Owner account (`kasir@kopidanco.id`), and a sample Cashier account (`staff@kopidanco.id`) for QA.

---

### M9.2 — Auth, Session & RBAC Enforcement (~10–14h)

#### Files to Create / Modify
- **[NEW] `src/lib/rbac/service.ts`** + **`src/lib/rbac/__tests__/service.test.ts`**:
  - `resolveStoreAccess(userId)`: Queries `StoreMembership` + `UserStoreRole` + `RolePermission` + `Permission` in a single Prisma query; returns `{ storeId, roles, permissions: Set<PermissionCode>, isOwner }` or `null` if inactive/missing.
  - `hasPermission(permissions, required)` and `getFirstAllowedStoreRoute(permissions)` (used for post-login redirect when a custom role doesn't have `pos:access`).
  - `assertNotLastActiveOwner(tx, storeId, targetUserId)` invariant helper + unit tests.
- **[MODIFY] `src/types/next-auth.d.ts`**, **`src/lib/auth.ts`**, **`src/lib/auth.config.ts`**, **`src/lib/actions/auth-actions.ts`**:
  - Store minimal identity in JWT: `{ id, isSuperAdmin, storeId?, rememberMe, expiresAt }`.
  - Reject login if `User.isActive === false` or (for non-super-admin) if `StoreMembership` is missing/inactive.
  - Redirect Super Admin to `/admin` and store users to their first permitted route (default `/kasir`).
- **[MODIFY] `src/proxy.ts`**:
  - Protect `/admin/*` (require `isSuperAdmin`) and store routes `/kasir`, `/pesanan`, `/menu`, `/pengaturan`, `/sales` (require non-super-admin with `storeId`).
  - Cross-redirect `/admin` ↔ `/kasir` appropriately if the wrong actor visits the other domain.
- **[MODIFY] `src/lib/auth-guard.ts`**:
  - `requireSuperAdmin()` / `requireApiSuperAdmin()` (verifies `isSuperAdmin && isActive` in DB).
  - `requireStoreSession()` / `requireApiStoreSession()` (uses `React.cache()` for RSCs; verifies active user + active membership + resolves effective `permissions`).
  - `requirePermission(code)` / `requireApiPermission(code)` (returns `403` JSON for API routes; redirects or renders 403 state for pages).
- **[MODIFY] Existing API Routes & Protected Pages**:
  - Gate every API route in `src/app/api/**` with `requireApiPermission(...)`:
    - `POST /api/orders` → `pos:access`; `GET /api/orders` → `orders:read`.
    - `GET /api/menu-items*`, `/api/categories*`, `/api/variants*` → `menu:read` (or `pos:access`).
    - `POST/DELETE` & full `PATCH` on menu/categories/variants & `/api/uploads/menu-image` → `menu:manage`.
    - Dedicated status toggle path (e.g. `PATCH /api/menu-items/[id]/status` or scoped branch in `PATCH /api/menu-items/[id]` when payload only updates `isActive`) → `menu:toggle_status` or `menu:manage`.
    - `/api/charges*` → `settings:charges`.
    - `/api/store/print-mode` → `settings:printer`; `/api/store/profile`, `/api/store/whatsapp`, `/api/store/language` → `settings:store`.
  - Gate protected pages in `src/app/(protected)/**` with `requirePermission(...)`.
  - Pass `permissions: PermissionCode[]` from `src/app/(protected)/layout.tsx` into `NavRail`, `BottomNav`, `SettingsSidebar`, `SettingsHub`, and `MenuCatalogWorkspace` to hide unauthorized nav links and write buttons (keeping the sold-out toggle enabled when `menu:toggle_status` is granted).

---

### M9.3 — Platform Super Admin Console (`/admin`) (~12–16h)

#### Files to Create
- **[NEW] `src/app/(admin)/layout.tsx`** + **`src/components/admin/admin-shell.tsx`**:
  - Dedicated lightweight layout gated by `requireSuperAdmin()` with navigation strictly for **Stores**, **Users**, and **Roles** (plus logout).
- **[NEW] Super Admin API Routes (`/api/admin/**`)**:
  - `GET/POST /api/admin/stores` & `PATCH /api/admin/stores/[id]`:
    - `POST` creates a `Store`, seeds default `Owner` & `Cashier` roles, and creates the required initial Owner (`name`, `email`, `password`) with `StoreMembership` + `Owner` role in a single Prisma transaction.
  - `GET/POST /api/admin/users` & `PATCH /api/admin/users/[id]`:
    - List users across stores (with store & role summary), create a user assigned to a store + role(s) (`name`, `email`, `password`), reset password, or toggle `isActive` (enforcing last-owner guard).
  - `GET/POST /api/admin/roles` & `PATCH/DELETE /api/admin/roles/[id]`:
    - Inspect and manage store roles & permission assignments per store (enforcing system-role protection).
- **[NEW] Super Admin Pages & Workspaces**:
  - `src/app/(admin)/admin/page.tsx` → redirects to `/admin/stores`.
  - `src/app/(admin)/admin/stores/page.tsx` + `src/components/admin/stores-workspace.tsx`: Store list + "Create Store" drawer/modal (Store Name + initial Owner `name`, `email`, `password`).
  - `src/app/(admin)/admin/users/page.tsx` + `src/components/admin/users-workspace.tsx`: User list filtered by store, create/edit user, assign roles, reset password, activate/deactivate.
  - `src/app/(admin)/admin/roles/page.tsx` + `src/components/admin/admin-roles-workspace.tsx`: Store selector + role & permission matrix.

---

### M9.4 — Store Team & Roles Management (`/pengaturan/pengguna` & `/pengaturan/peran`) (~10–16h)

#### Files to Create / Modify
- **[NEW] Store RBAC API Routes**:
  - `GET/POST /api/store/members` & `PATCH /api/store/members/[userId]` (gated by `members:manage`):
    - Scoped strictly to `session.storeId`.
    - `POST`: Create new staff user (`name`, `email`, `password`) + `StoreMembership` + selected `roleIds` (validated to belong to `session.storeId`) in one transaction.
    - `PATCH`: Update name, reset password, replace `roleIds`, or toggle `StoreMembership.isActive` (enforcing last-owner guard and preventing non-owners from escalating if restricted).
  - `GET/POST /api/store/roles` & `PATCH/DELETE /api/store/roles/[roleId]` (gated by `roles:manage`):
    - Scoped strictly to `session.storeId`.
    - Create/edit custom roles with permission checkboxes; protect `isSystem` roles from deletion and keep `OWNER` admin permissions intact.
- **[NEW] Settings Pages & Workspaces**:
  - `src/app/(protected)/pengaturan/pengguna/page.tsx` + `src/components/settings/members-workspace.tsx` + `src/components/settings/edit-member-drawer.tsx`:
    - Staff list showing name, email, assigned role badges, active status; `+ Tambah Pengguna` drawer (`name`, `email`, `password`, multi-select role checkboxes).
  - `src/app/(protected)/pengaturan/peran/page.tsx` + `src/components/settings/roles-workspace.tsx` + `src/components/settings/edit-role-drawer.tsx`:
    - Role list (`Owner`, `Cashier`, custom roles) with member count & permission count; drawer grouping the 10 permissions by module (`Kasir`, `Pesanan`, `Menu`, `Pengaturan`, `Tim & Peran`).
- **[MODIFY] Settings Navigation & i18n**:
  - Add `Pengguna` (`members:manage`) and `Peran & Akses` (`roles:manage`) entries to `src/components/layout/settings-sidebar.tsx` and `src/components/settings/settings-hub.tsx`.
  - Add all ID/EN strings to `src/lib/i18n/messages-id.ts` and `src/lib/i18n/messages-en.ts`.

---

## Definition of Done & Verification Checklist

### Automated Verification
- [ ] `bun test` passes unit tests for RBAC permission resolution, `getFirstAllowedStoreRoute`, last-owner invariant, and i18n key parity (`messages-id.ts` ↔ `messages-en.ts`).
- [ ] `bun run db:migrate` applies cleanly on both a fresh database and a database containing pre-M9 seeded users/orders without data loss.
- [ ] `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` pass with 0 errors.

### Manual & Security Verification
- [ ] **Super Admin Isolation:** Log in as Super Admin → lands on `/admin/stores`; visiting `/kasir`, `/menu`, or `GET /api/orders` is blocked (`403` / redirect to `/admin`).
- [ ] **Store Onboarding Flow:** Super Admin creates a new store + Owner (`name`, `email`, `password`) → log in as that new Owner → lands on `/kasir`, can manage menu/settings and complete a checkout immediately on Day 1.
- [ ] **Cashier RBAC & Granular Toggle:** Owner creates a Cashier (`name`, `email`, `password`) with default `Cashier` role → log in as Cashier → can use `/kasir`, `/pesanan`, `/pengaturan/printer`, and toggle menu `isActive` (`menu:toggle_status`), but cannot create/edit/delete menu items (`403`), edit store profile/charges (`403`), or access `/pengaturan/pengguna` or `/admin` (`403`).
- [ ] **Immediate Revocation:** While Cashier is logged in, Owner removes `pos:access` or deactivates the Cashier's membership → Cashier's very next request is immediately rejected without waiting for JWT expiry.
- [ ] **Last-Owner Guard:** Attempting to remove the `Owner` role from or deactivate the store's sole active Owner fails with a clear `400/409` error.
- [ ] **Cross-Tenant Isolation:** Store A's Owner cannot view, modify, or assign roles/members belonging to Store B (returns `403`/`404`).
