---
name: "Hearthboard"
description: "Warm, sunlit kitchen-tablet family command center with crisp planner grids, color-coded member lanes, and clear parent-admin controls."
---

## Overview

Hearthboard is a shared family chore and calendar system designed to live on a kitchen tablet and travel to parents' and kids' phones. It pairs a sunlit linen-and-ochre palette with crisp planner-grid structure so every family member can scan today's chores and upcoming events from across the kitchen without visual noise. Parents hold admin control to assign tasks and schedule family events, while everyone can filter the calendar by member, inspect any day's schedule, and check off completed chores.

## Colors

The palette pairs warm sunlit ochre (`primary`) and deep kitchen-tile teal (`secondary`) over an espresso-inked warm linen surface (`surface`). Each family member receives a distinct, accessible color token for calendar dots, filter pills, and chore attribution, always paired with their name or icon so color is never the sole signal.

```yaml
colors:
  member-elena: "#B84A27"
  member-elena-bg: "#FBEAE3"
  member-elena-text: "#7A2B12"
  member-david: "#1D4ED8"
  member-david-bg: "#E8F0FE"
  member-david-text: "#1E3A8A"
  member-mateo: "#15803D"
  member-mateo-bg: "#E6F6EC"
  member-mateo-text: "#14532D"
  member-sofia: "#B45309"
  member-sofia-bg: "#FEF3C7"
  member-sofia-text: "#78350F"
  success: "#15803D"
  success-bg: "#E6F6EC"
  warning: "#B45309"
  warning-bg: "#FEF3C7"
  light:
    primary: "#903F00"
    on-primary: "#FFFFFF"
    primary-container: "#B45309"
    on-primary-container: "#FFF1EB"
    secondary: "#006A63"
    on-secondary: "#FFFFFF"
    secondary-container: "#99EFE5"
    on-secondary-container: "#006F67"
    tertiary: "#005998"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#0072C0"
    on-tertiary-container: "#EEF3FF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FFF8F6"
    on-background: "#231914"
    surface: "#FFF8F6"
    surface-dim: "#EAD6CD"
    surface-bright: "#FFF8F6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF1EB"
    surface-container: "#FEEAE1"
    surface-container-high: "#F8E4DB"
    surface-container-highest: "#F2DFD6"
    on-surface: "#231914"
    surface-variant: "#FADDCE"
    on-surface-variant: "#564338"
    outline: "#897267"
    outline-variant: "#DDC1B3"
    inverse-surface: "#3A2E28"
    inverse-on-surface: "#FFEDE5"
    inverse-primary: "#FFB68E"
  dark:
    primary: "#FFB68E"
    on-primary: "#532200"
    primary-container: "#B45309"
    on-primary-container: "#FFF1EB"
    secondary: "#80D5CB"
    on-secondary: "#003733"
    secondary-container: "#007068"
    on-secondary-container: "#9AF0E5"
    tertiary: "#9FCAFF"
    on-tertiary: "#003259"
    tertiary-container: "#0072C0"
    on-tertiary-container: "#EEF3FF"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#1B110C"
    on-background: "#F2DFD6"
    surface: "#1B110C"
    surface-dim: "#1B110C"
    surface-bright: "#433731"
    surface-container-lowest: "#150C08"
    surface-container-low: "#231914"
    surface-container: "#281D18"
    surface-container-high: "#332822"
    surface-container-highest: "#3E322C"
    on-surface: "#F2DFD6"
    surface-variant: "#564338"
    on-surface-variant: "#DDC1B3"
    outline: "#A48C7F"
    outline-variant: "#564338"
    inverse-surface: "#F2DFD6"
    inverse-on-surface: "#3A2E28"
    inverse-primary: "#9B4500"
```

## Typography

**Outfit** brings friendly geometric clarity to section headers and calendar dates, **Instrument Sans** keeps chore titles and event descriptions crisp at arm's length on a tablet, and **Red Hat Mono** aligns due dates, times, and countdowns with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Outfit"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Outfit"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Outfit"
    fontSize: 26px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Outfit"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Outfit"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Red Hat Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The kitchen tablet dashboard uses a **Top Member Strip + Asymmetric Board** layout on a 1280px landscape canvas: a full-width header with the household title, current date, and Parent Admin lock/unlock control, followed by a 60% interactive calendar column on the left and a 40% stacked Selected Day & Due Chores column on the right. Spacing follows a strict 4px/8px grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy relies on tonal surface layers (`surface` canvas -> `surface-container-lowest` white cards -> `surface-container-low` inset panels) paired with crisp `1px` structural borders (`outline-variant`). Avoid heavy drop shadows; reserve subtle elevation only for floating modals and the parent PIN popover.

## Shapes

Crisp Planner Grid geometry keeps the board structured and easy to tap on a tablet: `12px` (`md`) for cards and calendar containers, `8px` (`DEFAULT`) for buttons and day cells, and `9999px` (`full`) for member filter pills and status badges.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel immediate and tactile on a touchscreen. Checkbox completions, member filter switches, and day selections respond within `100ms`, while parent-admin modals enter cleanly over `200ms`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is warm, direct, and scannable at a glance from across the kitchen. Use sentence case for chore titles and calendar events, title case for member names, and action verbs on buttons (`Assign Task`, `Add Event`, `Unlock Parent Mode`). Due states use plain urgency labels (`Due Today`, `Overdue`, `Due Tomorrow`, `Completed`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Checkbox** → `@components/checkbox.html` — `checkbox-standard`, `checkbox-group`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
