# M5b-5 — Mobile Web Pengaturan, Masuk & QA (`M16`–`M20`, `M01`)

> **Parent Milestone:** [M5b-mobile-web.md](M5b-mobile-web.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page `4. Mobile Web (390×844)`, frames `M01`, `M16`, `M17`, `M18`, `M19`, `M20` (Phase 1 subset)  
> **Target Effort:** ~8–11h (maps original `M5b.7` + `M5b.8` + cross-milestone QA)  
> **Prerequisite:** [M5b-1](M5b-1-foundation-shell.md) (for final QA: all of [M5b-1](M5b-1-foundation-shell.md)–[M5b-4](M5b-4-menu-backoffice.md))

---

## Objective

Ship the mobile `/pengaturan` hub (`M16`), Phase 1 mobile settings sub-pages (`M17`–`M20`), the Credentials-only mobile login screen (`M01`), and complete the end-to-end mobile + regression QA pass across the entire M5b milestone.

---

## Scope & Key Decisions

- **`M16` Pengaturan Hub (Phase 1 only):** **Hide** Phase 2 rows (`Template WhatsApp`, `Bahasa`, `EULA`, `Lisensi`) on mobile until M6. Show only `Profil Toko`, `Biaya Tambahan`, and `Printer Thermal (58mm)`, plus the account strip and `Keluar`. Do **not** restyle `/pengaturan/whatsapp` or `/pengaturan/bahasa-legal` in M5b.
- **Desktop redirect preserved:** `/pengaturan` becomes a real server page rendering `SettingsHub` (`md:hidden`) + `DesktopSettingsRedirect` (client `router.replace("/pengaturan/profil-toko")` when `(min-width: 768px)` matches). `NavRail` keeps linking directly to `/pengaturan/profil-toko`.
- **`M01` Masuk (Credentials-only):** **Omit** the Google Sign-In button and `atau` divider on mobile to maintain parity with `src/lib/auth.ts`.
- **iOS zoom prevention:** Update the `<textarea>` in `store-profile-workspace.tsx` to `text-base md:text-sm`.
- **Out of scope:** `M20` Bluetooth/USB pairing UI (M8) and `M21`–`M24` (M6).

---

## Files to Create / Modify

### Pengaturan (`M5b.7`)

- **[MODIFY] `src/app/(protected)/pengaturan/page.tsx`**
  - Replace hard server `redirect` with a server component fetching `store` (`name`, `address`), active additional charge count, and session `email`.
  - Render `<DesktopSettingsRedirect />` + `<SettingsHub />`.
- **[NEW] `src/components/settings/desktop-settings-redirect.tsx`**
  - Client component calling `router.replace("/pengaturan/profil-toko")` when `(min-width: 768px)` matches.
- **[NEW] `src/components/settings/settings-hub.tsx`** (`M16`, `md:hidden`)
  - Header `Pengaturan` / `Konfigurasi toko & POS`.
  - Phase 1 rows only:
    1. `Profil Toko` (`{name} • {address}`) → `/pengaturan/profil-toko`
    2. `Biaya Tambahan` (`{count} aturan dikonfigurasi`) → `/pengaturan/biaya-tambahan`
    3. `Printer Thermal (58mm)` (`Cetak Browser aktif`) → `/pengaturan/printer`
  - Account strip: store initials avatar, `{storeName} • Paman Kasir v1.6.0`, `{email} • Sesi aktif`.
  - Outlined red **`Keluar`** form button invoking `logoutAction`.
- **[MODIFY] `src/app/(protected)/pengaturan/layout.tsx`**
  - Content wrapper: `p-0 md:p-6` so mobile sub-pages own edge-to-edge `MobileTopBar` and `MobileActionBar`.
- **[MODIFY] `src/components/layout/settings-sidebar.tsx`**
  - Horizontal tab strip gets `hidden md:flex lg:hidden`.
- **[MODIFY] `src/components/settings/store-profile-workspace.tsx`** (`M17`)
  - `MobileTopBar` (`← Profil Toko`, back to `/pengaturan`), teal info banner `Ditampilkan di header Kasir & struk pelanggan`, stacked fields (address `<textarea>` updated to `text-base md:text-sm`), `Pratinjau Header Struk 58mm` (`32 kolom`).
  - Hide `Pratinjau Header Kasir` on mobile (`hidden md:block`).
  - `MobileActionBar`: outlined `Batal` + primary `Simpan Toko`.
- **[MODIFY] `src/components/settings/charges-workspace.tsx`** (`M18`)
  - `MobileTopBar` (`← Biaya Tambahan`, back to `/pengaturan`, `+ Tambah` pill action), search input, mobile cards with `Otomatis`/`Opsional` badges + round edit button only.
- **[MODIFY] `src/components/settings/edit-charge-drawer.tsx`** (`M19`)
  - `mobileVariant="fullscreen"`, wrapping `Tipe Harga` chips, `%`/`Rp` prefixed input, switch cards, footer `Batal` + `Simpan Biaya`.
- **[MODIFY] `src/components/settings/printer-browser-workspace.tsx`** (`M20`, Phase 1 subset)
  - `MobileTopBar` (`← Printer 58mm`, back to `/pengaturan`).
  - Active `Cetak Browser 58mm` card (`32 kolom`, `Aktif`), print setup guide, Phase 2 roadmap notice.
  - `MobileActionBar` with full-width primary `Cetak Uji`. Hide inline desktop `Cetak Uji` button below `md`.

### Masuk (`M5b.8`)

- **[MODIFY] `src/app/(auth)/masuk/page.tsx`** & **`src/components/auth/login-form.tsx`** (`M01`)
  - Below `md`: `186px` teal hero band (store icon tile, `Paman Kasir`, `Kasir POS modern untuk UMKM & kedai kopi`), overlapping rounded card (`-mt-6 mx-4 rounded-3xl`: `Masuk ke Kasir`, Email, Kata Sandi, Remember Me, `Masuk` — **no Google button**), footer `Paman Kasir v1.6.0 • Mode Web & Mobile`.
  - Tablet portrait banner (`md`–`lg`) and `560px` desktop split sidebar (`lg+`) remain unchanged.

---

## Verification Checklist

- [ ] `bun test && bun run typecheck && bun run lint && bun run format:check && bun run build` pass with 0 errors.
- [ ] At `390×844` and `360×800`:
  - `/pengaturan` shows `M16` hub with `BottomNav` active and only the 3 Phase 1 rows (`Profil Toko`, `Biaya Tambahan`, `Printer 58mm`).
  - Each sub-page hides `BottomNav`, shows `MobileTopBar` returning to `/pengaturan`, and `Keluar` signs out cleanly.
  - `M17` address textarea does not trigger iOS zoom; `M19` opens fullscreen; `M20` triggers `Cetak Uji` print dialog.
  - `M01` shows the teal hero + overlapping Credentials-only card and signs in cleanly.
- [ ] Full cross-milestone QA pass at `390×844`, `360×800`, `768×1024`, and `1280×800` (see [M5b-mobile-web.md](M5b-mobile-web.md#definition-of-done--verification-checklist)).
