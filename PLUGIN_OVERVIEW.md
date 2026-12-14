Give every BB window a calm, monochrome workspace with consistent control proportions, subtle hairline borders, and colour accents reserved for primary actions and provider logos.

## What you get

- **Matched light and dark palettes:** `#ffffff` / `#fafafa` surfaces in light mode and `#191919` / `#1f1f1f` in dark mode, with blue primary send controls that switch to green on hover and amber working spinners.
- **Unified control geometry:** Two control heights (`32px` for chrome, navigation, and inputs; `24px` for nested row actions and composer footer controls), consistent `6px`/`8px`/`12px`/`16px` radii on a `4px` spacing grid, `44px` top chrome with `8px` corner insets, and `1.6px` non-scaling Hugeicons strokes.
- **Full-bleed diffs, flat settings, and standalone queue:** Single-surface diff panels separated by `1px` hairlines, borderless filled controls and two-tier section dividers across settings, and a detached rounded queue card above the composer.
- **Coloured provider logos and calm motion:** Distinct brand hues for provider icons across the sidebar, composer trigger, and model picker; minimal UI motion with smooth anchored dropdown transitions and active spinners.

## Typography and code themes

- Loads `Golos Text` for UI and Cyrillic prose (`16px / 1.52` assistant prose, compact heading scale, borderless horizontal-rule tables, recessed code blocks) and `JetBrains Mono` for code and integrated terminals, bundled with `pierre-light` and `pierre-dark` syntax themes.
- Select **Claudyan** from **Settings -> Appearance** or run `bb theme set plugin:claudyan:claudyan` in a terminal.

## Requirements

The stylesheet imports `Golos Text` and `JetBrains Mono` from https://fonts.googleapis.com when online, falling back to local `Inter`, `system-ui`, and `ui-monospace` stacks when offline. No account, API key, or external server is required.
