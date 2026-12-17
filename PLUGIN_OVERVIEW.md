Give every BB window a calm, uncluttered workspace where panels, controls, and typography follow one rhythm and colour accents stay reserved for primary actions and provider logos.

## What you get

- **Matched light and dark palettes:** `#ffffff` / `#fafafa` surfaces in light mode and `#191919` / `#1f1f1f` in dark mode, with blue primary send controls that turn green on hover, green link hover states, and amber working spinners.
- **Centered New thread screen:** Optically centers the standalone composer when Home has no extra sections, and automatically returns to standard top flow when homepage widgets or mobile recents appear.
- **Unified control geometry:** Two control heights (`32px` chrome and inputs, `24px` nested actions and composer footer), consistent `6px`/`8px`/`12px`/`16px` radii on a `4px` grid, `44px` top chrome, and `1.6px` non-scaling Hugeicons strokes.
- **Refined chat, diffs, and menus:** Full-bleed diff panels with hairline seams, detached `Queue` and `Uncommitted` banners, quiet `Worked for` / `Working…` activity headers, flat settings cards, and unified `/` slash and `@` mention menus.
- **Built-in & third-party plugin harmony:** Restyles BB's built-in `Tasks` plugin (toolbar, list, detail canvas, sidebar, `Manage`, and modals) and matches thread-header plugin controls (`auto-compact`) and sidebar widgets (`provider-usage`) to the rest of the shell, with distinct brand colours for every provider logo.
- **Live customization in Settings:** Open **Settings -> Plugins -> Claudyan** to pick an accent colour (`Blue`, `Monochrome`, `Orange`, `Green`, `Purple`, `Pink`, or custom `#hex`), switch hover highlights (`Green` or `Match accent`), style provider logos (`Color`, `Mono`, or `Muted`), and adjust chat text size (`12px`–`20px`) with instant live preview.

## Typography and code themes

- Uses `Golos Text` for UI and prose (including Cyrillic) and `JetBrains Mono` for code blocks and integrated terminals, paired with bundled `pierre-light` and `pierre-dark` syntax themes.
- Enable **Claudyan** in **Settings -> Appearance** or run `bb theme set plugin:claudyan:claudyan`.

## Requirements

The stylesheet loads `Golos Text` and `JetBrains Mono` from https://fonts.googleapis.com when online and falls back to local `Inter`, `system-ui`, and `ui-monospace` fonts offline. No account, API key, or external service is required.
