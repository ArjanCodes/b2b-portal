---

name: housekeeping
description: Review and tidy code before finishing development work in the B2B portal repo — simplicity, performance, unused code and dependencies, design (coupling, cohesion, DRY, KISS, YAGNI, single responsibility), security (tenant scoping, roles, server actions, the API, the Stripe webhook, secrets), one consistent look in the UI (shadcn components, tokens, sizes, states, wording). Run the short pass before finishing any change (before saying it's done, committing or opening a PR); run the full pass when asked for housekeeping or a cleanup: it also checks for updates, known vulnerabilities, stale suppressions and stale skills.
---

# Housekeeping

The code quality rules for this repo live here. Other docs point to this
skill instead of keeping their own.

## When

- **Short pass:** before finishing any development work: before saying it's
  done, committing, or opening a PR. Look at the change (`git diff
  origin/main`) and the code right around it, not the whole repo.
- **Full pass:** when asked for housekeeping or a cleanup. Same questions,
  over a folder, a feature or the whole repo, and then "Upkeep" below. A
  full pass over the whole repo runs the `ui-audit` skill too.

Fix what you find as part of the work when it's small and clearly better.
Something bigger or out of scope becomes an issue (see "Tracking work in
GitHub issues" in portal-guidelines). Don't make changes just to have
something to show: "nothing to tidy" is a fine answer.

## The questions

1. **Shortest solution.** Looking at the problem as a whole, is this the
   shortest solution that fully solves it? Could a different approach, an
   existing function in the feature or in `src/lib/`, a shadcn component,
   or the platform make most of the new code unnecessary?
2. **Simpler, same behaviour.** Can code be removed, merged or straightened
   without losing functionality? Fewer branches, fewer states, fewer
   layers; a few clear lines over a clever general solution.
3. **Unused things.** Is there code, a parameter, a type, a component, a
   test helper, a file or a dependency that nothing uses any more,
   including what this change made obsolete? knip (`pnpm lint`) finds
   unused files, exports and dependencies, but not an unused parameter, a
   branch that can't happen, or a prop every caller passes the same.
4. **Performance, cheaply.** Is there an easy win that adds no complexity:
   a database call in a loop (one query with `in` instead), a query that
   reads whole documents for one field (`select`), the same data fetched
   twice for one page, a list without a limit over something that grows,
   a `"use client"` higher up the tree than the part that needs it, an
   effect that reruns because its inputs aren't stable? Skip anything that
   needs caches, extra state or new machinery to pay off.
5. **Design.**
   - **KISS / YAGNI:** no speculative abstractions, options or extension
     points "for later".
   - **DRY:** the same knowledge (a rule, a format, a constant) lives in one
     place. Three similar lines beat a premature helper; repeat logic that
     must change together does not. The `single-source-*` rules in `lint/`
     enforce some of these (currency, dates, Stripe metadata).
   - **Single responsibility and cohesion:** each function, module and file
     does one thing, and what belongs together sits together: a domain's
     code in its `src/features/<domain>/` folder, in the file for its
     layer (`src/features/README.md`). If a file grows too big, mixes
     layers, or new code has no natural home, split or move it.
   - **Coupling and abstraction:** features talk through small, clear
     interfaces; nothing reaches into another feature's `db.ts`. `core.ts`
     imports no surface (`no-surface-imports-in-core`). An abstraction
     earns its place by hiding something real, not by wrapping one call.
     Keep restructuring proportional: move things because it makes the code
     clearer now, not for hypothetical needs.
6. **Easier to work on.** Would a better name, a short comment saying _why_,
   a test for the case just fixed, or a gotcha added to a skill save the
   next person time? Do the docs (`AGENTS.md`, README, `DESIGN.md`,
   `docs/`, `src/features/README.md`) still match the code? Does every new
   test guard behaviour (`prune-tests` skill)?
7. **Security.** Does the code touch one of these? Then read it as someone
   who wants to misuse it would. Otherwise there is nothing to do here.
   - **Another organization's data:** does every query for an
     organization's rows take the organization from the session, never
     from the input? Can a member of one organization read or change
     another's seats, learners, orders, quotes or invoices by changing an
     id?
   - **Roles:** can a member do what only an organization admin may, or a
     customer reach `/admin` or an admin action? Is the check on the
     server, not only a hidden button?
   - **Server actions:** made with the clients in `src/lib/safe-action.ts`
     (lint enforces it), input validated by its schema, no more returned
     than the page needs.
   - **The public API** (`/api/v0`): API key checked, the key's
     organization used for every query, rate limits in place.
   - **The Stripe webhook:** the signature verified before anything is
     read; handling the same event twice is harmless.
   - **Secrets and personal data:** no secret in a `NEXT_PUBLIC_` variable
     or a client component (lint enforces both), and none, nor a password,
     a token or a learner's details, in a log line, an error shown to the
     user, a Teams message or an email to someone else.
   - **Auth:** passwords, sessions, password reset, 2FA, email
     verification and rate limits (`src/lib/auth/`).
   - **Deploys:** the `Dockerfile` (no secrets in the image) and the
     workflows' secrets and permissions in `.github/workflows/`.

   A problem you can't fix in this change: describe it in your summary,
   so the maintainer decides where it goes.
8. **One look.** Does the change touch what a person sees (a page, a
   component, a label, an email)? Then compare it with the nearest thing
   of the same kind: another table, dialog, form or page header. Otherwise
   there is nothing to do here.
   - **A component that exists already:** `src/components/ui/` (the list
     is in `DESIGN.md`): `Button` and its variants, `Card`, `Dialog`,
     `AlertDialog` and `ConfirmActionDialog`, `DataTable` with
     `SortHeader` and `Pagination`, `PageHeader`, `Badge`, `Form`,
     `Skeleton`, `sonner` toasts. Does new markup build again what one of
     these does? Use the component.
   - **Colours:** the theme's tokens as Tailwind classes (`bg-primary`,
     `text-muted-foreground`, `border-input`, `text-destructive`,
     `text-stale`), never a hex, `rgb()` or a palette class
     (`text-gray-700`, `bg-amber-500`). The tokens are in
     `src/app/globals.css` and `DESIGN.md`. Emails use
     `src/lib/email-theme.ts` instead.
   - **The same kind of thing, the same values:** radius, text size and
     weight, padding and gaps, icon size. `DESIGN.md` lists the scale.
     The value most used for that kind of thing is the standard (icons
     are `size-4`, body text `text-sm`), and an arbitrary value
     (`text-[13px]`, `p-[20px]`) needs a reason.
   - **States:** hover, keyboard focus, disabled and selected, as its
     neighbours have them. The focus ring is the shadcn one (`ring`); a
     control without it shows focus another way.
   - **Waiting and empty:** a page that loads shows a `Skeleton` in the
     shape of what comes; a list with nothing in it says so and what to
     do next; a pending button says what it's doing.
   - **Both themes and both sizes:** does it read in light and in dark,
     and at 375px wide without sideways scrolling? A value that only suits
     one theme is a token missing.
   - **Words:** labels in sentence case, "…" as one character, and the
     same word for the same thing everywhere: seats, learners, members,
     quotes, invoices as the app already names them.
   - **Results:** a mutation that worked says so in a toast; one that
     failed says what couldn't be done, then why, next to the form or in
     a toast, never only in the console.

   A diff shows class names, not how they look together. When the change
   is about looks, look at it with `sandbox:shots` (`sandbox` skill), in
   both themes and both sizes.

   In the full pass, count what the components use and read the tail of
   each list, where the odd ones are:

   ```sh
   # Arbitrary values (sizes, radii, colours outside the scale)
   grep -rhoE '\b[a-z:-]*-\[[^] "]+\]' src --include='*.tsx' |
     grep -vE '^(data|aria|group|peer|has|supports)-' | sort | uniq -c | sort -rn
   # Palette colours instead of tokens (emails have their own, so not there)
   grep -rhoE '\b(bg|text|border|ring|fill|stroke)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose|gray|slate|zinc|neutral|stone)-[0-9]{2,3}\b' \
     src --include='*.tsx' --exclude-dir=emails | sort | uniq -c | sort -rn
   # Colours written out, outside the token and email definitions
   grep -rnE '#[0-9a-fA-F]{3,8}\b|rgba?\(|hsl\(' src --include='*.tsx' --include='*.css' |
     grep -vE 'src/app/globals.css|src/emails/'
   # Radii, text sizes, icon sizes
   for p in 'rounded(-[a-z0-9]+)?' 'text-(xs|sm|base|lg|[0-9]?xl)' 'size-[0-9.]+|h-[0-9.]+ w-[0-9.]+'; do
     echo "== $p"; grep -rhoE "\b($p)\b" src --include='*.tsx' | sort | uniq -c | sort -rn
   done
   ```

   Look at where a value is used before changing it: some are meant (a
   round avatar, the tour's overlay). Bring a stray one in line as part
   of the pass. Moving a whole kind of value to a token, or anything that
   changes how a screen looks at a glance, is an issue, for the maintainer
   to look at first.

## Upkeep

Only in the full pass, and always for the whole repo, even when the pass
is about one folder: these checks need the network and aren't about one
piece of code.

1. **Updates.** Dependabot (`.github/dependabot.yml`) opens one grouped PR
   a month for npm patch and minor versions, one for the actions and one
   for the Docker base image. What it leaves out is checked here:
   - Open Dependabot PRs: `gh pr list --author app/dependabot`. Is one
     red or waiting? Find out why.
   - Major versions: `pnpm outdated </dev/null`. Each major gets its own
     issue, unless one is open already. Prisma 7 waits for a MongoDB
     driver adapter (the comment in `dependabot.yml`).
   - The SDKs the fakes copy (`stripe`, `@scaleway/sdk`,
     `@scaleway/sdk-client`): an update comes with the fake updated to
     the new API version (`AGENTS.md`, "Fakes must match").
   - Node: `.node-version` and the `Dockerfile` change their major
     together; `@types/node` follows that version, not the newest.
   - `xlsx` comes from SheetJS's CDN, not npm (README): check
     https://cdn.sheetjs.com for a newer version by hand.
   - An update also moves what the package itself depends on, so run all
     the checks under "Checks" even for a patch.
2. **Known vulnerabilities.** `pnpm audit --prod </dev/null` (CI runs it
   at `--audit-level=high` every Monday) and the open Dependabot alerts:

   ```sh
   gh api 'repos/ArjanCodes/b2b-portal/dependabot/alerts?state=open' --jq '.[] |
     "\(.security_advisory.severity)  \(.dependency.package.name)  \(.security_advisory.summary)"'
   ```

   Fix each one by updating. One that can't be fixed yet gets an issue that
   says why. Is every advisory in `pnpm.auditConfig.ignoreGhsas`
   (`package.json`) still needed? Take it out and run `pnpm audit`.
3. **Suppressions.** Is every `biome-ignore`, `@ts-expect-error`,
   `ignore*` entry in `knip.json` and skipped test (`.skip`, `.fixme`)
   still needed? Take it out and run the checks: if they pass, it stays
   out.
4. **Skills.** Is every gotcha in `.agents/skills/` and `AGENTS.md` still
   true? Does the file, function, command or setting it names still exist?
   Fix or remove the ones that aren't, and merge the ones that say the
   same thing.
5. **The repo.** Close issues whose work is done. Delete branches that are
   merged (`git branch -r --merged origin/main`).

## Checks

`AGENTS.md` ("Commands") has them all. At least `pnpm verify`; and the
ones for what you touched: `pnpm test:models` for seats, Kajabi grants or
the Stripe webhook, `pnpm test:e2e` (or the specs for the pages you
changed) for UI and flows, `pnpm build` for config and routing,
`pnpm docker:measure` for the `Dockerfile`. CI runs all but the last.

## Report

In the summary of the work, say in a line or two what housekeeping changed,
or that it found nothing. Mention anything left for later with its issue.
After a full pass, also say what upkeep found: what was updated, what is
waiting for a major version, and which alerts are open. And say which
differences in the UI's look were brought in line and which are left.
