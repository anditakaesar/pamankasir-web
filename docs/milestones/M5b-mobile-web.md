# M5b — Mobile Web Styling (390×844)

> **Parent Plan:** [WebImplementationPlan.md](../WebImplementationPlan.md)  
> **Visual Reference:** [pos-web.figcraft](../pos-web.figcraft) — Page `4. Mobile Web (390×844)`, frames `M01`–`M20` (Phase 1 subset)  
> **Target Effort:** ~44–57 work-hours (split into 5 shippable PR chunks)  
> **Prerequisite:** [M5](M5-settings-qa-deploy.md) (Phase 1 complete)

---

## Objective

Restyle every **Phase 1** screen for phones (**viewport < 768px**, Tailwind `< md`) following Page 4 of `pos-web.figcraft`. Phones get a 4-tab bottom navigation, bottom sheets, full-screen editors, a 2-step cart (cart sheet → full-screen Detail Pesanan), payment entry with the phone's own number keypad, and a Pengaturan hub. Tablet portrait (`≥ 768px`), tablet landscape, and desktop layouts must stay **unchanged**. No new backend features.

---

## Chunk Index

| Chunk     | File                                                         | Maps To           | Screens / Scope                                                                                                                                  | Est.        |
| --------- | ------------------------------------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| **M5b-1** | [M5b-1-foundation-shell.md](M5b-1-foundation-shell.md)       | `M5b.1` + `M5b.2` | Hook, viewport, safe-area, 16px inputs, toast, `BottomNav`, `MobileTopBar`, `MobileActionBar`, `Modal` sheet, `SlideOverDrawer` fullscreen/sheet | ~9–12h      |
| **M5b-2** | [M5b-2-kasir.md](M5b-2-kasir.md)                             | `M5b.3`           | `M02` Kasir, `M03` Pilih Varian sheet, `M04` Keranjang sheet, `M05` Detail Pesanan fullscreen                                                    | ~10–12h     |
| **M5b-3** | [M5b-3-pembayaran-pesanan.md](M5b-3-pembayaran-pesanan.md)   | `M5b.4` + `M5b.5` | `M06` Pembayaran, `M07` Pratinjau Struk, `M08` Pesanan, `M09` Detail Transaksi, `formatIdrCompact`                                               | ~11–14h     |
| **M5b-4** | [M5b-4-menu-backoffice.md](M5b-4-menu-backoffice.md)         | `M5b.6`           | `M10`–`M15` Menu, Kategori, Varian + fullscreen/sheet editors                                                                                    | ~6–8h       |
| **M5b-5** | [M5b-5-pengaturan-masuk-qa.md](M5b-5-pengaturan-masuk-qa.md) | `M5b.7` + `M5b.8` | `M16` Pengaturan Hub, `M17`–`M20` sub-pages (Phase 1 subset), `M01` Masuk + QA                                                                   | ~8–11h      |
| **Total** |                                                              |                   |                                                                                                                                                  | **~44–57h** |

### Execution Dependency

```mermaid
flowchart LR
  C1["M5b-1: Foundation & Shell"]
  C2["M5b-2: Kasir M02–M05"]
  C3["M5b-3: Pembayaran & Pesanan M06–M09"]
  C4["M5b-4: Menu Backoffice M10–M15"]
  C5["M5b-5: Pengaturan, Masuk & QA"]

  C1 --> C2
  C1 --> C3
  C1 --> C4
  C1 --> C5
  C2 -.->|"Checkout flow QA"| C3
```

---

## Scope

### In Scope

- **Breakpoint:** mobile = `< md` (`768px`). Tablet portrait at `≥ 768px` keeps the `88px` `NavRail` and current `< lg` fallbacks.
- **Shell:** `BottomNav`, `MobileTopBar`, `MobileActionBar`, `Modal` bottom-sheet variant, `SlideOverDrawer` fullscreen/sheet variants, safe-area insets, `16px` mobile inputs.
- **Screens:** `M01` Masuk, `M02`–`M05` Kasir, `M06`–`M07` Pembayaran & Pratinjau Struk, `M08`–`M09` Pesanan, `M10`–`M15` Menu / Kategori / Varian + editors, `M16`–`M20` Pengaturan (Phase 1 subset).

### Out of Scope (Phase 2 — hidden on mobile)

- `M02b` Grid/List view toggle (M6).
- WhatsApp buttons on `M05`, `M07`, `M09` (M6).
- `M20` Bluetooth/USB pairing UI: `Terhubung` banner, paired-device list, `Putuskan`, `+ Hubungkan Printer Baru` (M8).
- `M21` Template WhatsApp, `M22` Pilih Bahasa, `M23` EULA, `M24` Lisensi (M6). `/pengaturan/whatsapp` and `/pengaturan/bahasa-legal` are not linked from `M16` and are not restyled in M5b.
- Browser Back (`history.pushState`) overlay hook (deferred; rely on explicit `←`, `X`, or backdrop tap).

---

## Resolved Spec Decisions

1. **`M01` Masuk — Google Sign-In:** Omit Google SSO button and `atau` divider on mobile; keep Credentials-only parity with `src/lib/auth.ts`.
2. **`M02` Kasir — Empty Cart Bar:** Hide bottom cart bar when empty on **mobile only (`< md`)**; keep tablet portrait (`md–lg`) unchanged.
3. **`M06` Pembayaran — Cash Input:** Plain numeric digits while editing (`inputMode="numeric"`, `pattern="[0-9]*"`) with formatted `Rp …` readout/helper so mobile caret never jumps.
4. **`M07` Receipt Preview — WhatsApp Placeholder:** Hide the existing disabled `"Bagikan via WhatsApp (Segera Hadir)"` button on mobile (`hidden md:inline-flex`); keep it unchanged on `md+`.
5. **`M08` Pesanan — Single Filter Row:** One horizontally scrolling chip row on mobile preserving **combinable AND filters** (vertical divider between `Tipe` and `Bayar`; `Semua` resets both).
6. **`M12` Categories — Mobile Card Actions:** Keep Delete inside `EditCategoryDrawer` (`M13`) only; hide `↑`/`↓` reorder buttons on mobile; use `dnd-kit` `TouchSensor` activation delay.
7. **`M16` Pengaturan Hub — Phase 2 Rows:** Hide `Template WhatsApp`, `Bahasa`, `EULA`, and `Lisensi` rows on mobile until M6. Show only `Profil Toko`, `Biaya Tambahan`, `Printer Thermal (58mm)`, account strip, and `Keluar`.
8. **Overlay Dismissal:** Defer `history.pushState` hook out of M5b.
9. **Responsive-first:** Use Tailwind responsive classes first; reserve `useIsMobile()` strictly for behavioral splits (cart sheet vs drawer, mobile order detail fullscreen vs right drawer).

```mermaid
flowchart TD
  subgraph Shell["(protected)/layout.tsx"]
    NR["NavRail - hidden below md"]
    MAIN["main - flex-1"]
    BN["BottomNav - md:hidden, root tabs only"]
  end
  MAIN --> K["/kasir M02"]
  K -->|cart bar| CS["MobileCartSheet M04 - bottom sheet"]
  CS -->|Detail Pesanan| OD["Full-screen Detail Pesanan M05"]
  OD -->|Bayar| PAY["/kasir/pembayaran M06 - no BottomNav"]
  PAY --> RP["Receipt modal M07"]
  K -->|tap product| VP["Variant picker as bottom sheet M03"]
  MAIN --> P["/pesanan M08"] -->|tap card| PD["Full-screen detail M09"]
  MAIN --> M["/menu M10, M12, M14"] -->|edit| ME["Full-screen editors M11, M15 / sheet M13"]
  MAIN --> S["/pengaturan Hub M16"] --> SS["Sub-pages M17-M20 - TopBar + sticky ActionBar"]
  SS -->|edit charge| CE["Full-screen editor M19"]
```

---

## Definition of Done & Verification Checklist

### Automated Verification

- [ ] `bun test` (including `src/lib/__tests__/format.test.ts`), `bun run typecheck`, `bun run lint`, `bun run format:check`, and `bun run build` all pass with 0 errors.

### Manual Mobile Walkthrough (`390×844` & `360×800`)

- [ ] Each Phase 1 mobile route/state matches its FigCraft frame (`M01`–`M20`, Phase 1 subset).
- [ ] `BottomNav` appears only on root tabs with the correct active state; no content is hidden behind `BottomNav` or cart bar.
- [ ] Full sale: add variant item (sheet) → cart sheet → Detail Pesanan → `Bayar` → enter cash with phone keypad → `Kembalian` → `Pratinjau Struk` (no WhatsApp button) → `Konfirmasi Pembayaran` → 58mm print.
- [ ] Pesanan card → full-screen detail → `Cetak Ulang Struk`.
- [ ] Menu: toggle `Aktif`, edit menu (full-screen), edit category (sheet with Delete inside), drag-reorder categories by touch.
- [ ] Pengaturan hub (Phase 1 rows only) → each sub-page → back arrow returns to hub; `Keluar` signs out.
- [ ] No horizontal page scroll at `360px`; all touch targets ≥ `44px`; focusing any input/textarea doesn't zoom on iOS Safari; safe-area padding correct on notched phones.

### Regression (`768×1024` & `1280×800`)

- [ ] `NavRail`, `400px` order ticket, tablet portrait cart bar (always visible when empty), `460px` drawers, settings sidebar/tab strip, payment `TouchNumericKeypad`, disabled WhatsApp preview button in `ReceiptPreviewModal`, and `/pengaturan` → `/pengaturan/profil-toko` redirect all behave identically to before M5b.
