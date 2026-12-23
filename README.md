# Paman Kasir Web

Touch-friendly **Web & Tablet Point of Sale (POS)** adaptation of **Paman Kasir** (v1.6.0) built with Next.js, React, and Tailwind CSS. Designed for `1280×800` desktop/tablet landscape and `768×1024` tablet portrait viewports with Material Design 3 Teal (`#006A60`) styling, `44px+` touch targets, Bahasa Indonesia (and English) UI, and 58mm thermal receipt printing.

---

## Tech Stack

- **Runtime & Framework:** [Next.js 16](https://nextjs.org) (App Router, Turbopack), React 19, TypeScript 5, [Bun](https://bun.sh)
- **Styling:** Tailwind CSS v4 (M3 Teal light palette, `Inter` + monospace thermal receipt typography)
- **Planned Fullstack Layer (Phase 1):** PostgreSQL 16, Prisma ORM, Auth.js (NextAuth v5 — Email/Password & Google SSO), `zod`, local-disk `StorageProvider` (`sharp` WebP uploads), and 58mm Browser Print (`@page` 58mm CSS)
- **Planned Phase 2 Extras:** List View, WhatsApp Web sharing & templates, ID/EN i18n, Tablet Portrait drawer polish, and optional direct Web Bluetooth / WebUSB ESC/POS 58mm printing

---

## Design & Implementation Docs

### UI/UX Design
- [`docs/pos-web.figcraft`](docs/pos-web.figcraft) — Complete 3-page FigCraft design file (Design System & Components, 16 Landscape `1280×800` screens, 3 Portrait Tablet `768×1024` screens)
- [`docs/pos-mobile.figcraft`](docs/pos-mobile.figcraft) — Mobile Compose UI v1.6.0 reference design (23 screens)
- [`docs/PosWebDesignPlan.md`](docs/PosWebDesignPlan.md) — Web & Tablet UI/UX design plan and checklist

### Implementation Roadmap
- [`docs/WebImplementationPlan.md`](docs/WebImplementationPlan.md) — Main 2-phase fullstack implementation plan

| Milestone | Phase | Focus | Plan |
| --- | --- | --- | --- |
| **M1** | Phase 1 | Foundation, Prisma Schema, Auth & App Shell | [`M1-foundation-auth-shell.md`](docs/milestones/M1-foundation-auth-shell.md) |
| **M2** | Phase 1 | Core POS Register & Variant Selection | [`M2-core-pos-register.md`](docs/milestones/M2-core-pos-register.md) |
| **M3** | Phase 1 | Checkout, 58mm Browser Print & Order History | [`M3-checkout-print-orders.md`](docs/milestones/M3-checkout-print-orders.md) |
| **M4** | Phase 1 | Menu, Categories & Variants Backoffice | [`M4-menu-categories-variants.md`](docs/milestones/M4-menu-categories-variants.md) |
| **M5** | Phase 1 | Settings Core, Tablet QA & Production Deploy | [`M5-settings-qa-deploy.md`](docs/milestones/M5-settings-qa-deploy.md) |
| **M6** | Phase 2 | List View, WhatsApp Templates & i18n / Legal | [`M6-list-view-whatsapp-i18n-legal.md`](docs/milestones/M6-list-view-whatsapp-i18n-legal.md) |
| **M7** | Phase 2 | Tablet Portrait Polish | [`M7-tablet-portrait-polish.md`](docs/milestones/M7-tablet-portrait-polish.md) |
| **M8** | Phase 2 (Opt.) | Direct Web Bluetooth / WebUSB ESC/POS 58mm | [`M8-web-bluetooth-usb-escpos.md`](docs/milestones/M8-web-bluetooth-usb-escpos.md) |

---

## Getting Started

Install dependencies and start the local development server with Bun:

```bash
bun install
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

```bash
bun dev               # Start Next.js development server
bun run build         # Build production bundle
bun run start         # Run production server
bun run typecheck     # Run TypeScript type checking (tsc --noEmit)
bun run lint          # Run ESLint
bun run format        # Format codebase with Prettier
bun run format:check  # Check formatting with Prettier
```

---

## License

Paman Kasir is free software licensed under the **GNU Affero General Public License v3.0 (AGPLv3)**.
