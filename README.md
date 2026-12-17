# Claudyan (`bb-plugin-claudyan`)

A calm, monochrome light & dark UI redesign for [BB](https://getbb.app) — optically centered New thread screen, unified 4px-grid controls, full-bleed diffs, refined slash/mention menus, `Golos Text` + `JetBrains Mono` typography, and matching light/dark code themes.

> [!NOTE]
> **Active development** — Claudyan is polished continuously with frequent releases. Run `bb plugin update claudyan` to stay on the latest build, and leave a ⭐ if you enjoy the theme!

## Preview

### Dark

![Claudyan dark theme](./screenshots/workspace-dark.jpg)

### Light

![Claudyan light theme](./screenshots/workspace-light.jpg)

### More screenshots

| Claudyan Settings & Customization | Model Picker & Thread Info |
| :---: | :---: |
| ![Claudyan Settings & Customization](./screenshots/settings-dark.jpg) | ![Model Picker & Thread Info](./screenshots/model-picker-dark.jpg) |
| **Quick Search Palette** | **Centered New Thread & Slash Menu** |
| ![Quick Search Palette](./screenshots/search-dark.jpg) | ![Centered New Thread & Slash Menu](./screenshots/home-dark.jpg) |

## Highlights

- **Light & dark monochrome surfaces** (`#ffffff` / `#fafafa` and `#191919` / `#1f1f1f`) with crisp hairline seams, blue primary actions with green hover states, and amber working spinners.
- **Centered New thread screen** when Home shows only the composer, falling back cleanly when homepage sections or mobile recents are present.
- **Consistent control scale** (`32px` chrome/inputs, `24px` nested controls, `4px` spacing grid, uniform `1.6px` Hugeicons strokes).
- **Refined chat & developer surfaces**: full-bleed diffs, detached `Queue` / `Uncommitted` banners, quiet `Worked for` / `Working…` activity headers, flat settings, and redesigned `/` & `@` typeahead popovers.
- **Built-in & third-party plugin polish**: restyles BB's built-in `Tasks` plugin (list, filters, detail view, `Manage`, modals) and matches header controls (`auto-compact`) and sidebar widgets (`provider-usage`) to native chrome, plus distinct brand hues for provider logos.
- **Typography & syntax themes**: `Golos Text` + `JetBrains Mono` bundled with `pierre-light` and `pierre-dark` code themes.
- **Built-in customization** (**Settings → Plugins → Claudyan**): switch accent colors (`Blue`, `Monochrome`, `Orange`, `Green`, `Purple`, `Pink`, or custom `#hex`), choose `Green` vs `Match accent` hover highlights, toggle `Color` / `Mono` / `Muted` provider logos, and pick chat text size (`12px`–`20px`) with live preview.

## Install

Install from the [BB Marketplace](https://getbb.app/marketplace/claudyan) or via CLI:

```sh
bb plugin install https://github.com/evlaso/bb-plugin-claudyan
```

Then pick **Claudyan** under **Settings -> Appearance**, or run:

```sh
bb theme set plugin:claudyan:claudyan
```

## Update

```sh
bb plugin update claudyan
```

## Feedback

Spotted an unstyled screen, edge case, or third-party plugin widget that looks out of place? [Open an issue](https://github.com/evlaso/bb-plugin-claudyan/issues) with a screenshot — visual fixes usually land the same day.
