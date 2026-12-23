# Tailwind CSS v4 Reference & v3 Migration

## Setup (v4)

### Vite (`@tailwindcss/vite`)
```ts
// vite.config.ts
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss()],
});
```

### PostCSS (`@tailwindcss/postcss`)
```js
// postcss.config.mjs
export default {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
```

### Main CSS Entry
```css
@import "tailwindcss";
```

## CSS-First Configuration Directives

### `@theme` — Design Tokens
Define custom design tokens directly in CSS; Tailwind automatically generates matching utilities and CSS custom properties.

```css
@import "tailwindcss";

@theme {
  --font-display: "Satoshi", "sans-serif";
  --color-brand-500: oklch(0.62 0.21 255);
  --breakpoint-3xl: 120rem;
  --ease-fluid: cubic-bezier(0.3, 0, 0, 1);
}
```

- Reset a namespace before defining custom values using `--color-*: initial;`.
- Reference other CSS variables inside `@theme inline { ... }`.

### `@utility` — Custom Utilities
Replaces `@layer utilities` for custom utilities so they work with variants (`hover:`, `md:`, etc.):

```css
@utility content-auto {
  content-visibility: auto;
}
```

### `@custom-variant` — Custom Variants (e.g., Class-Based Dark Mode)
By default, `dark:` uses `prefers-color-scheme`. For class- or attribute-based dark mode:

```css
@custom-variant dark (&:where(.dark, .dark *));
```

### `@source` — Content Detection
Tailwind v4 automatically detects template files while respecting `.gitignore`. Add extra paths explicitly when needed (e.g., external UI packages):

```css
@source "../node_modules/@acme/ui";
```

### `@reference` — Using `@apply` in Scoped Styles (Vue/Svelte/CSS Modules)
```css
@reference "../app.css";

.custom-btn {
  @apply rounded-lg bg-brand-500 px-4 py-2 text-white;
}
```

## Notable v3 → v4 Changes

| v3 Utility / Behavior | v4 Equivalent |
| :--- | :--- |
| `@tailwind base; @tailwind components; @tailwind utilities;` | `@import "tailwindcss";` |
| `shadow-sm` / `shadow` | `shadow-xs` / `shadow-sm` |
| `rounded-sm` / `rounded` | `rounded-xs` / `rounded-sm` |
| `blur-sm` / `blur` | `blur-xs` / `blur-sm` |
| `ring` (default 3px, blue) | `ring-3` (in v4 `ring` is 1px `currentColor`) |
| `outline-none` | `outline-hidden` (for accessible custom focus) or `outline-none` (`outline-style: none`) |
| `bg-gradient-to-r` | `bg-linear-to-r` (also `bg-radial`, `bg-conic`) |
| `bg-opacity-50` / `text-opacity-50` | `bg-black/50` / `text-black/50` |
| `flex-shrink-0` / `flex-grow` | `shrink-0` / `grow` |
| `overflow-ellipsis` | `text-ellipsis` |
| `space-x-*` / `space-y-*` | Still supported, but prefer `gap-*` on flex/grid containers |
| Default border color (`gray-200`) | `currentColor` — specify border color explicitly (e.g., `border-slate-200`) |
| Default button cursor (`pointer`) | `default` — add `cursor-pointer` explicitly if desired |
| `!bg-red-500` (prefix important) | `bg-red-500!` (trailing `!` modifier) |
| `bg-[--my-var]` | `bg-(--my-var)` |
