# M6-3 — i18n Core & `15. Pengaturan — Bahasa & Legal`

> **Parent Milestone:** [M6-list-view-whatsapp-i18n-legal.md](M6-list-view-whatsapp-i18n-legal.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — `15. Pengaturan — Bahasa & Legal`  
> **Previous Chunk:** [M6-2-whatsapp-templates-share.md](M6-2-whatsapp-templates-share.md)  
> **Next Chunk:** [M6-4-i18n-screens.md](M6-4-i18n-screens.md)

---

## Objective

Build the zero-dependency typed ID/EN i18n infrastructure (with cookie mirroring for `/masuk`), bundle verbatim `EULA` and `GNU AGPLv3` legal documents for standalone Docker builds, and ship the `/pengaturan/bahasa-legal` workspace plus mobile `SettingsHub` links.

---

## Scope

### In Scope

- `src/lib/i18n/types.ts` (`AppLanguage`, `TranslationParams`, `LANGUAGE_COOKIE_NAME = "paman-kasir-lang"`, `interpolate`, `parseAppLanguage`).
- `src/lib/i18n/messages-id.ts` & `src/lib/i18n/messages-en.ts` covering navigation, auth, register, variants, payment, receipts, orders, menu CRUD, and settings.
- `src/lib/i18n/__tests__/messages.test.ts`: key parity, non-empty value check, placeholder token parity, `interpolate`, and `parseAppLanguage`.
- `src/lib/i18n/i18n-provider.tsx` (`I18nProvider` + `useI18n()`) wired in `src/app/layout.tsx` (cookie fallback) and `src/app/(protected)/layout.tsx` (authoritative `Store.language`, syncing `document.documentElement.lang` and cookie).
- `src/lib/legal/eula.ts`: verbatim user-provided EULA (`Copyright (c) 2026 Andita Fahmi`, sections 1–3).
- `src/lib/legal/agplv3.ts`: verbatim copy of root `LICENSE` (no runtime `fs.readFileSync` dependency in `.next/standalone`).
- `PATCH /api/store/language` with `updateStoreLanguageSchema`, scoped to `session.storeId`, setting `paman-kasir-lang` cookie and calling `revalidatePath("/", "layout")`.
- `/pengaturan/bahasa-legal` (`src/components/settings/language-legal-workspace.tsx`):
  - `Bahasa Aplikasi` selector (`Bahasa Indonesia` / `English`) with optimistic switch and rollback on API error.
  - `Tentang Aplikasi` displaying dynamic `APP_VERSION_LABEL` from `src/lib/version.ts` (`Paman Kasir Web ${APP_VERSION_LABEL} • © 2026 Andita Fahmi • GNU AGPLv3`) — never hardcoded `v1.6.0`.
  - Accessible tabbed reader (`EULA (Perjanjian Pengguna)` | `Lisensi (GNU AGPLv3)`) with scrollable body and `MobileTopBar` on `< md`.
- Update mobile `SettingsHub` (`src/components/settings/settings-hub.tsx` & `src/app/(protected)/pengaturan/page.tsx`) to include links to `/pengaturan/whatsapp` and `/pengaturan/bahasa-legal`.

### Out of Scope

- Migrating all screen components to `t(...)` (`M6-4`).

---

## Files to Create / Modify

- **[NEW] `src/lib/i18n/types.ts`**, **`src/lib/i18n/messages-id.ts`**, **`src/lib/i18n/messages-en.ts`**, **`src/lib/i18n/i18n-provider.tsx`**, **`src/lib/i18n/__tests__/messages.test.ts`**
- **[NEW] `src/lib/legal/eula.ts`**, **`src/lib/legal/agplv3.ts`**
- **[NEW] `src/app/api/store/language/route.ts`**
- **[NEW] `src/components/settings/language-legal-workspace.tsx`**
- **[MODIFY] `src/lib/settings/schemas.ts`**, **`src/lib/settings/__tests__/settings-schemas.test.ts`**
- **[MODIFY] `src/app/layout.tsx`**, **`src/app/(protected)/layout.tsx`**, **`src/app/(protected)/pengaturan/page.tsx`**, **`src/app/(protected)/pengaturan/bahasa-legal/page.tsx`**
- **[MODIFY] `src/components/settings/settings-hub.tsx`**

---

## Verification Checklist

- [ ] `messages.test.ts` key-parity and placeholder-parity tests pass via `bun test`.
- [ ] `bun run typecheck`, `bun run lint`, targeted `bunx prettier --check`, and `bun run build` pass.
- [ ] Language selector persists across reload and mirrors `paman-kasir-lang` cookie; both `EULA` and `Lisensi (GNU AGPLv3)` tabs scroll cleanly on mobile and desktop; version displays dynamically from `package.json`.
