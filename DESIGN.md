---
version: alpha
name: B2B Portal
description: >-
  Self-service portal where business customers buy course seats and assign
  them to learners. Built on shadcn/ui (new-york) and Tailwind v4 with Inter,
  slate neutrals, and a class-based dark theme.
colors:
  # Light theme
  background: "hsl(0 0% 100%)"
  foreground: "hsl(222.2 84% 4.9%)"
  card: "hsl(0 0% 100%)"
  card-foreground: "hsl(222.2 84% 4.9%)"
  popover: "hsl(0 0% 100%)"
  popover-foreground: "hsl(222.2 84% 4.9%)"
  primary: "hsl(222.2 47.4% 11.2%)"
  primary-foreground: "hsl(210 40% 98%)"
  secondary: "hsl(210 40% 96.1%)"
  secondary-foreground: "hsl(222.2 47.4% 11.2%)"
  muted: "hsl(210 40% 96.1%)"
  muted-foreground: "hsl(215.4 16.3% 46.9%)"
  accent: "hsl(210 40% 96.1%)"
  accent-foreground: "hsl(222.2 47.4% 11.2%)"
  destructive: "hsl(0 84.2% 60.2%)"
  destructive-foreground: "hsl(210 40% 98%)"
  destructive-surface: "hsl(0 84.2% 60.2%)"
  stale: "hsl(32 95% 44%)"
  success: "hsl(163 94% 24%)"
  info: "hsl(201 96% 32%)"
  warning: "hsl(26 90% 37%)"
  danger: "hsl(345 83% 41%)"
  border: "hsl(214.3 31.8% 91.4%)"
  input: "hsl(214.3 31.8% 91.4%)"
  ring: "hsl(222.2 84% 4.9%)"
  chart-1: "hsl(220 70% 50%)"
  chart-2: "hsl(160 60% 45%)"
  chart-3: "hsl(30 80% 55%)"
  chart-4: "hsl(280 65% 60%)"
  chart-5: "hsl(340 75% 55%)"
  # Dark theme (.dark)
  dark-background: "hsl(222.2 84% 4.9%)"
  dark-foreground: "hsl(210 40% 98%)"
  dark-card: "hsl(222.2 84% 4.9%)"
  dark-card-foreground: "hsl(210 40% 98%)"
  dark-popover: "hsl(222.2 84% 4.9%)"
  dark-popover-foreground: "hsl(210 40% 98%)"
  dark-primary: "hsl(163 94% 41%)"
  dark-primary-foreground: "hsl(222.2 47.4% 11.2%)"
  dark-secondary: "hsl(217.2 32.6% 17.5%)"
  dark-secondary-foreground: "hsl(210 40% 98%)"
  dark-muted: "hsl(217.2 32.6% 17.5%)"
  dark-muted-foreground: "hsl(215 20.2% 65.1%)"
  dark-accent: "hsl(217.2 32.6% 17.5%)"
  dark-accent-foreground: "hsl(210 40% 98%)"
  dark-destructive: "hsl(0 84.2% 60.2%)"
  dark-destructive-foreground: "hsl(210 40% 98%)"
  dark-destructive-surface: "hsl(0 73.7% 41.8%)"
  dark-stale: "hsl(43 96% 56%)"
  dark-success: "hsl(158 64% 52%)"
  dark-info: "hsl(198 93% 60%)"
  dark-warning: "hsl(43 96% 56%)"
  dark-danger: "hsl(351 95% 71%)"
  dark-border: "hsl(217.2 32.6% 17.5%)"
  dark-input: "hsl(215 25% 27%)"
  dark-ring: "hsl(163 94% 41%)"
  dark-chart-1: "hsl(220 70% 50%)"
  dark-chart-2: "hsl(160 60% 45%)"
  dark-chart-3: "hsl(30 80% 55%)"
  dark-chart-4: "hsl(280 65% 60%)"
  dark-chart-5: "hsl(340 75% 55%)"
typography:
  text-xs:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  text-meta:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: 400
  text-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  text-base:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  text-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
  text-xl:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
  text-2xl:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: 400
    lineHeight: 32px
  text-title:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: -0.022em
  text-3xl:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: 400
    lineHeight: 36px
  text-4xl:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: 400
    lineHeight: 40px
  text-7xl:
    fontFamily: Inter
    fontSize: 72px
    fontWeight: 400
    lineHeight: 72px
  text-9xl:
    fontFamily: Inter
    fontSize: 128px
    fontWeight: 400
    lineHeight: 128px
rounded:
  sm: 4px
  md: 6px
  lg: 8px
  xl: 12px
  2xl: 16px
  3xl: 24px
  full: 9999px
spacing:
  unit: 4px
components:
  style: new-york
  base-color: slate
---

# B2B Portal Design

## Overview

The portal is a self-service app. Business customers buy course seats and assign them to learners. It has a light theme and a class-based dark theme. It uses Next.js 16, React 19, Tailwind 4 and shadcn/ui.

## Colors

Tokens live in `src/app/globals.css` as HSL triplets. Tailwind reads them through `@theme`. The dark theme sets the `.dark` class.

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | 0 0% 100% | 222.2 84% 4.9% | |
| `foreground` | 222.2 84% 4.9% | 210 40% 98% | |
| `card` | 0 0% 100% | 222.2 84% 4.9% | |
| `card-foreground` | 222.2 84% 4.9% | 210 40% 98% | |
| `popover` | 0 0% 100% | 222.2 84% 4.9% | |
| `popover-foreground` | 222.2 84% 4.9% | 210 40% 98% | |
| `primary` | 222.2 47.4% 11.2% | 163 94% 41% | |
| `primary-foreground` | 210 40% 98% | 222.2 47.4% 11.2% | |
| `secondary` | 210 40% 96.1% | 217.2 32.6% 17.5% | |
| `secondary-foreground` | 222.2 47.4% 11.2% | 210 40% 98% | |
| `muted` | 210 40% 96.1% | 217.2 32.6% 17.5% | |
| `muted-foreground` | 215.4 16.3% 46.9% | 215 20.2% 65.1% | |
| `accent` | 210 40% 96.1% | 217.2 32.6% 17.5% | |
| `accent-foreground` | 222.2 47.4% 11.2% | 210 40% 98% | |
| `destructive` | 0 84.2% 60.2% | 0 84.2% 60.2% | |
| `destructive-foreground` | 210 40% 98% | 210 40% 98% | |
| `destructive-surface` | 0 84.2% 60.2% | 0 73.7% 41.8% | |
| `stale` | 32 95% 44% | 43 96% 56% | |
| `success` | 163 94% 24% | 158 64% 52% | Paid, active, verified |
| `info` | 201 96% 32% | 198 93% 60% | Neutral news, such as sent or open |
| `warning` | 26 90% 37% | 43 96% 56% | Needs attention: pending, expiring |
| `danger` | 345 83% 41% | 351 95% 71% | Failed, disabled, the danger button |
| `border` | 214.3 31.8% 91.4% | 217.2 32.6% 17.5% | |
| `input` | 214.3 31.8% 91.4% | 215 25% 27% | |
| `ring` | 222.2 84% 4.9% | 163 94% 41% | |
| `chart-1` | 220 70% 50% | 220 70% 50% | |
| `chart-2` | 160 60% 45% | 160 60% 45% | |
| `chart-3` | 30 80% 55% | 30 80% 55% | |
| `chart-4` | 280 65% 60% | 280 65% 60% | |
| `chart-5` | 340 75% 55% | 340 75% 55% | |

`stale`, `success`, `info`, `warning` and `danger` are status colours: use them for text, borders and tinted backgrounds (`bg-warning/3`), never a Tailwind palette colour. The light values reach 4.5:1 on `card` for small text. `destructive` stays for filled destructive buttons. Toasts fill with a status colour and use `text-background`. Chart tokens are `chart-1` to `chart-5`. They stay the same in both themes.

## Typography

The font is Inter, loaded with `next/font/google` as `--font-sans`. The fallback is the system sans stack. One monospace use exists (`font-mono`). The scale uses only the Tailwind sizes found in `src/`: `text-xs`, `meta` (13px, for secondary text in rows and lists and helper text under fields), `sm`, `base`, `lg`, `xl`, `2xl`, `title` (28px, tight leading and letter spacing, for the page title), `3xl`, `4xl`, `7xl` and `9xl`. `meta` and `title` are defined in `globals.css` and known to `cn()`. `text-sm` is the most common. Page titles come from `PageTitle` in `src/components/ui/page-header.tsx`, through `PageHeader` or alone where the title sits next to an image or a badge. No text size is set by hand (`text-[…]`) outside the emails. Weights in use are light, normal, medium, semibold, bold and extrabold.

## Layout

Spacing uses Tailwind's 4 px unit. The `container` utility centres content. It has 2rem of side padding and a 1400px maximum width.

## Shapes

`--radius` is 0.5rem. Radii derive from it: `rounded-lg` is 8px, `rounded-md` is 6px, `rounded-sm` is 4px. The code also uses `rounded-xl`, `rounded-2xl`, `rounded-3xl`, `rounded-full` and two fixed values (10px and 14px).

## Components

The shadcn style is `new-york`. The base colour is `slate`, with CSS variables. Components live in `src/components/ui/`:

`alert`, `alert-dialog`, `autosize-textarea`, `avatar`, `avatar-menu`, `badge`, `brand`, `breadcrumb`, `bulk-upload-form`, `button`, `card`, `checkbox`, `command`, `confirm-action-dialog`, `copy-to-clipboard`, `country-dropdown`, `data-table`, `dialog`, `dropdown-menu`, `form`, `hamburger-menu-link`, `hover-card`, `input`, `input-otp`, `label`, `loading-image`, `mode-toggle`, `page-header`, `pagination`, `popover`, `qr-code`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `sonner`, `sort-header`, `switch`, `table`, `toggle`, `toggle-group`, `toggle-with-check`, `tooltip`.

## Email

`src/lib/email-theme.ts` defines its own colours for emails.

| Name | Value |
|---|---|
| `background` | #142D45 |
| `background-light` | #2A5677 |
| `primary` | #00D396 |
| `primary-light` | #A1F7DB |
| `fog` | #EDEDF0 |
