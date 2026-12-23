# Tailwind CSS Utility Cheatsheet

## Layout, Flexbox & Grid

- **Display**: `block`, `inline-block`, `flex`, `inline-flex`, `grid`, `hidden`, `contents`
- **Flex**: `flex-row`, `flex-col`, `flex-wrap`, `flex-1`, `shrink-0`, `grow`, `items-center`, `justify-between`, `gap-4`
- **Grid**: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`, `col-span-2`, `row-span-2`, `auto-rows-fr`, `place-items-center`, `gap-x-6 gap-y-4`
- **Positioning**: `relative`, `absolute`, `fixed`, `sticky`, `inset-0`, `top-0 right-4`, `z-10`
- **Sizing**: `w-full`, `h-dvh`, `size-10` (sets both width & height), `min-w-0` (prevents flex/grid overflow), `max-w-7xl mx-auto`
- **Overflow & Aspect**: `overflow-hidden`, `overflow-x-auto`, `aspect-video`, `aspect-square`, `object-cover`

## Spacing

- Scale: `1` = `0.25rem` (`4px` at 16px root). In v4, spacing is dynamic (`calc(var(--spacing) * N)`), so values like `p-17` or `gap-13` work without arbitrary brackets.
- Padding / Margin: `p-*`, `px-*`, `py-*`, `pt-*`, `ps-*` / `pe-*` (logical start/end), `m-*`, `-mt-4` (negative margin).

## Typography

- **Size & Leading**: `text-xs`, `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-2xl/tight` (size/line-height shorthand)
- **Weight & Style**: `font-normal`, `font-medium`, `font-semibold`, `font-bold`, `italic`, `tabular-nums`
- **Alignment & Wrapping**: `text-left`, `text-center`, `text-balance`, `text-pretty`, `truncate`, `line-clamp-2`, `break-words`
- **Tracking**: `tracking-tight`, `tracking-wide`, `uppercase`

## Colors, Borders & Effects

- **Opacity modifier**: `bg-slate-900/80`, `text-white/90`, `border-slate-200/60`
- **Gradients (v4)**: `bg-linear-to-r from-indigo-500 via-sky-500 to-emerald-500`
- **Borders & Rings**: `border`, `border-slate-200`, `divide-y divide-slate-200`, `rounded-lg`, `rounded-full`, `ring-1 ring-inset ring-slate-900/10`
- **Shadows & Filters**: `shadow-xs`, `shadow-sm`, `shadow-md`, `shadow-lg`, `backdrop-blur-md`, `opacity-50`

## Transitions & Motion

- `transition`, `transition-colors`, `transition-transform`, `duration-200`, `ease-out`
- `hover:-translate-y-0.5`, `active:scale-95`
- `motion-safe:animate-pulse`, `motion-reduce:transition-none`
- Entry animations (v4): `starting:opacity-0 starting:translate-y-2`

## Variants & Selectors

- **Breakpoints (mobile-first)**: `sm:` (40rem / 640px), `md:` (48rem / 768px), `lg:` (64rem / 1024px), `xl:` (80rem / 1280px), `2xl:` (96rem / 1536px)
- **Max-width breakpoints**: `max-md:`
- **Container queries (built-in in v4)**: add `@container` (or `@container/card`) on parent, then `@sm:`, `@md:`, `@lg:` (or `@md/card:`) on children
- **Interactive states**: `hover:`, `focus:`, `focus-visible:`, `focus-within:`, `active:`, `disabled:`, `aria-expanded:`, `data-[state=open]:`
- **Parent / Sibling**: `group` + `group-hover:`, `peer` + `peer-checked:`, `has-[:checked]:`
- **Children**: `*:rounded-lg` (direct children), `first:`, `last:`, `odd:`, `even:`
- **Dark mode**: `dark:bg-slate-950 dark:text-slate-100`

## Arbitrary Values & Properties

- Arbitrary value: `grid-cols-[240px_1fr]`, `w-[calc(100%-2rem)]`
- CSS variable shorthand (v4): `bg-(--surface-color)`, `text-(--fg-muted)`
- Arbitrary property: `[mask-type:luminance]`
- Arbitrary variant: `[&>svg]:size-4`
