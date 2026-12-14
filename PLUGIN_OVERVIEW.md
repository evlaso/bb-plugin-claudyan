Give every BB window a calm, monochrome workspace with consistent control proportions, subtle hairline borders, and colour accents reserved for primary actions and provider logos.

## What you get

- **Matched light and dark palettes:** `#ffffff` / `#fafafa` surfaces in light mode and `#191919` / `#1f1f1f` in dark mode, with blue primary send controls that switch to green on hover and amber working spinners.
- **Unified control geometry:** Two control heights (`32px` for chrome, navigation, and inputs; `24px` for nested row actions), consistent `6px`/`8px`/`12px`/`16px` radii on a `4px` spacing grid, and `1.6px` non-scaling Hugeicons strokes.
- **Coloured provider logos:** Distinct brand hues for provider icons across the sidebar, composer trigger, and model picker so active agents stay easy to tell apart.
- **Zero-motion UI:** Disables UI enter/exit transitions while keeping running spinners active, and widens or aligns popovers, menus, and queue drawers to the main column.

## Typography and code themes

- Loads `Golos Text` for UI and Cyrillic prose and `JetBrains Mono` for code blocks and integrated terminals, bundled alongside matching `pierre-light` and `pierre-dark` syntax highlighting palettes.
- Select **Claudyan** from **Settings -> Appearance** or run `bb theme set plugin:claudyan:claudyan` in a terminal.

## Requirements

The stylesheet imports `Golos Text` and `JetBrains Mono` from `https://fonts.googleapis.com` when online, falling back to local `Inter`, `system-ui`, and `ui-monospace` stacks when offline. No account, API key, or external server is required.
