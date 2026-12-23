---
name: tailwindcss
description: >-
  Guides authoring, styling, configuring, and refactoring UI with Tailwind CSS
  (v4 CSS-first and v3 config-based). Use this skill whenever working with
  Tailwind CSS classes, theme tokens, responsive layouts, dark mode, custom
  utilities, or Tailwind setup and migration in this project.
---

# Tailwind CSS Skill

Use this skill to write clean, maintainable, idiomatic Tailwind CSS and configure Tailwind accurately for the project's version.

## 1. Detect the Tailwind Version First

Before editing styles or configuration, inspect `package.json` and the main CSS entry file:

- **Tailwind CSS v4 (default for new projects)**:
  - Uses `@import "tailwindcss";` in CSS (no `@tailwind base/components/utilities`).
  - Configured CSS-first via `@theme`, `@utility`, `@custom-variant`, `@plugin`, and `@source`.
  - Installed via `@tailwindcss/vite`, `@tailwindcss/postcss`, or `@tailwindcss/cli`.
- **Tailwind CSS v3**:
  - Uses `tailwind.config.{js,ts,cjs,mjs}` and `@tailwind base; @tailwind components; @tailwind utilities;`.

For v4 syntax, directives, and v3-to-v4 differences, read [v4-migration-and-features.md](./references/v4-migration-and-features.md).

## 2. Core Authoring Guidelines

1. **Never construct class names dynamically**: Tailwind scans source files statically. Always write complete class names so they are not purged.
   - Bad: `` `bg-${color}-500` ``
   - Good: map keys to complete static strings (e.g., `{ red: "bg-red-500", blue: "bg-blue-500" }`).
2. **Utility-first, minimize `@apply`**: Keep styling in markup/components. Reserve `@apply` or `@utility` for genuinely reusable low-level primitives or styling third-party HTML you do not control.
3. **Mobile-first responsive design**: Style the base (mobile) layout unprefixed, then layer breakpoints upward (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`). Prefer container queries (`@container`, `@sm:`, `@md:`) for reusable components.
4. **Use theme tokens over arbitrary values**: Prefer standard scale tokens (`gap-4`, `rounded-lg`, `text-sm`) or custom `@theme` tokens over one-off arbitrary values (`p-[13px]`, `text-[#1a2b3c]`).
5. **Logical & consistent class ordering**: Group classes predictably:
   1. Layout & positioning (`flex`, `grid`, `relative`, `z-10`)
   2. Box model & sizing (`w-full`, `max-w-3xl`, `p-4`, `gap-3`)
   3. Typography (`text-sm`, `font-medium`, `leading-6`)
   4. Visuals (`bg-white`, `border`, `rounded-xl`, `shadow-sm`)
   5. Transitions & interactive/responsive states (`transition`, `hover:bg-slate-50`, `focus-visible:outline-2`, `dark:bg-slate-900`)
6. **Accessible interactive states**: Always pair `hover:` with `focus-visible:` states, respect `motion-safe:` / `motion-reduce:` for animations, and include `disabled:` styles on form controls and buttons.

## 3. Reference Documentation

Load these references on demand when needed:

- [v4-migration-and-features.md](./references/v4-migration-and-features.md): CSS-first `@theme` setup, custom utilities/variants, installation plugins, and v3 → v4 breaking changes.
- [utility-cheatsheet.md](./references/utility-cheatsheet.md): Quick reference for layout, spacing, typography, colors, effects, variants, container queries, and arbitrary syntax.

## 4. Verification

After making Tailwind CSS changes:

1. Run the project build or dev server (e.g., `npm run build`) to verify CSS compiles without unknown directive or utility errors.
2. Confirm no dynamic class interpolation was introduced that could drop utilities in production builds.
3. Verify responsive breakpoints, dark mode, and keyboard focus states (`focus-visible:`) if UI markup changed.
