---

name: ui-audit
description: Audit the B2B portal's pages the way people use them — accessibility (axe on every page, keyboard, zoom, both themes), Lighthouse best practices, page weight, and the security headers of the deployed app. Run after changes to the layout, navigation, shared UI components, theme or fonts, in a full housekeeping pass, or when asked for an audit.
---

# UI audit

Housekeeping reviews the code, and the `sandbox` skill looks at one change.
This audit goes over many pages at once with tools, so it isn't part of
every change. Run it:

- after changes to the shell around every page (`src/app/dashboard/layout.tsx`,
  `src/app/admin/layout.tsx`, the sidebar, `src/components/ui/`,
  `src/app/globals.css`, fonts),
- in a full housekeeping pass over the whole repo,
- when asked for an audit.

Fix what's small and clearly better. Anything bigger becomes an issue (see
"Tracking work in GitHub issues" in the `guidelines` skill), one per problem.
In a full housekeeping pass, fix nothing: every finding becomes an issue,
as "Filing issues" in the `housekeeping` skill says.

## Setup

Start this worktree's sandbox (`sandbox` skill) and read `baseUrl` from
`.sandbox/demo.json`. Keep all output in the scratchpad, not the repo.

Audit as the personas that see different pages: `owner` for the customer
pages, `member` for what a non-admin sees, `pending` for the waiting state,
`sysadmin` for `/admin`. The page list is under "Where things are" in the
`sandbox` skill; take the ids from `seeded` in `demo.json`. Add the pages
without a login: `/auth/login`, `/auth/signup`, `/api/v0/reference`.

## The checks

### 1. Accessibility: axe on every page

Lighthouse runs only part of axe, and gives a page 100 that still has
serious axe violations. Run all of axe with [axe-check.ts](axe-check.ts),
once per persona, every route in one call:

```sh
pnpm exec tsx .agents/skills/ui-audit/axe-check.ts <abs out dir> owner \
  /dashboard /dashboard/learners /dashboard/organization/billing
```

For the pages without a login, use the persona `none`: logged in, they
redirect away.

```sh
pnpm exec tsx .agents/skills/ui-audit/axe-check.ts <abs out dir> none \
  /auth/login /auth/signup /api/v0/reference
```

It opens each page as the persona, waits until it's ready (as `sandbox:shots`
does; the API reference, which isn't a Next.js page, once its requests
are done), loads axe-core from cdnjs into it and prints the violations as
`<impact> <rule> <selectors>`. A violation in the sidebar or header shows
on every page: report it once.

Tools catch about a third of the problems, so also check by hand, in a
`runFlow` script or the browser:

- **Keyboard only:** Tab through each page: every link, button and menu
  reachable in a sensible order, focus visible, Escape closes dialogs and
  menus, focus goes back to what opened them.
- **Zoom and width:** `sandbox:shots` already fails on sideways scrolling
  at 375px. Also look at 200% zoom on desktop: nothing cut off or
  overlapping.
- **Both themes:** `sandbox:shots` takes light and dark; look at both.
  Text on `muted` and the `stale` and `destructive` colours are where
  contrast goes wrong first.
- **Meaning:** one `<h1>` per page, headings in order, buttons and icon
  buttons with a name (an `aria-label` or `sr-only` text), form fields
  with a `<label>` (the forms use placeholders; a placeholder is not a
  label), tables with header cells, link text that makes sense on its own.

### 2. Best practices and weight: Lighthouse

Lighthouse needs the session cookie as a header:

```sh
node -e 'const c=require("./.sandbox/demo.json").personas.owner.cookie;
  console.log(JSON.stringify({Cookie:`${c.name}=${c.value}`}))' > <dir>/headers.json
npx -y lighthouse@12 <baseUrl>/dashboard --quiet \
  --chrome-flags="--headless=new" --extra-headers=<dir>/headers.json \
  --only-categories=accessibility,best-practices,performance \
  --output=json --output-path=<dir>/dashboard.json </dev/null
```

Check `finalDisplayedUrl` in the report: a redirect to `/auth/login` means
the cookie didn't take. Read the failing audits, not just the scores.

- **Performance scores from the sandbox mean nothing:** it runs `next dev`.
  Use the report for what doesn't depend on the build: images without a
  size or at the wrong size (`next/image` handles both), a page that loads
  a big client bundle it doesn't use (a heavy component that could be
  dynamic, a `"use client"` higher up than needed), requests repeated on
  every navigation.
- `valid-source-maps` and `bf-cache` fail in dev mode; ignore them.

### 3. Security headers

They come from `headers()` in `next.config.ts`, so the local app has them
too, but check the deployed one:

```sh
curl -sI https://business-dev.arjancodes.com/auth/login
curl -sI https://business.arjancodes.com/auth/login
```

Look for `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` and the
`Content-Security-Policy`, and no `X-Powered-By`. `http://` should
redirect to `https://`. The policy is only `form-action 'self'` now; a
fuller one (scripts, `frame-ancestors`) is a change to propose in an
issue, not to make in an audit: Stripe checkout, the Kajabi images and
the API reference all need to keep working with it.

## Gotchas

- The sandbox stops after 30 minutes without a request. An audit that
  suddenly fails to connect: `pnpm sandbox start` again (ids change on a
  restart: read `demo.json` again).
- Personas' pages differ: `pending` sees the waiting state on every
  dashboard page, and a customer route opened as `sysadmin` is a 404.

## Report

A short table per persona and page: axe violations by impact, Lighthouse
accessibility and best-practices scores. Then the findings grouped by
check, each with the page, what's wrong and why it matters. Say what you
fixed, which issues you opened, and what needs a decision.
