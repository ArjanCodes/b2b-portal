---

name: sandbox
description: Look at a change in the running B2B portal. One command takes screenshots of any routes at desktop and mobile size in light and dark, and one short Playwright script clicks through a flow with screenshots and a video. Use it to verify any UI or flow change, to make before-and-after evidence for a PR, or when a task says "check it in the browser".
---

# Sandbox

The sandbox is this worktree's own copy of the app: `next dev` with hot reload, an in-memory MongoDB, fakes of Stripe, Kajabi and Scaleway, and seeded personas. Code: `tests/sandbox/`. README section "Sandbox" explains it.

## Start

A fresh worktree has no `node_modules` and no Prisma client. Run `pnpm install && pnpm db:generate` first.

```sh
pnpm sandbox start   # about 3 s warm, under 1 s when it runs already
```

- A cold start compiles the app first and can take a minute. It has not hung.
- It prints `.sandbox/demo.json`: `baseUrl`, `fakeServicesUrl`, `personas` and `seeded` ids.
- Each worktree gets its own ports. Never set a port and never copy a URL from another worktree.
- It stops itself after 30 minutes without a request. Start it again when you need it.
- Never use `pnpm dev` to verify. It needs a real `.env` and talks to real services.

## Look: screenshots

```sh
pnpm sandbox:shots --out <absolute dir> [--persona owner] /dashboard /dashboard/learners/<seeded.laraLearnerId>
```

- One PNG per route, size and theme: `<route>--<desktop|mobile>--<light|dark>.png`. Desktop is 1440x900, mobile is 375x667.
- It waits until the page is ready: React hydrated, no streaming placeholder and no skeleton (`.animate-pulse`) left, all images loaded, and every animation that ends (the admin pages' fade-in) finished. The files never show a skeleton or a half-faded page.
- The dashboard scrolls inside an inner element, so a normal full-page screenshot stops at the viewport. This command makes the viewport as tall as the content, so each file holds the whole page.
- It exits 1 when a page answers HTTP 400 or more (a wrong persona gets a 404), redirects, or scrolls sideways (the same check as `tests/e2e/no-sideways-scroll.spec.ts`). It prints each problem.
- Pass every route in one call. Ten routes take about 8 s.
- For before and after, run it once before your first edit and once after, into two folders.
- Use your session scratchpad for `--out`, not the repo.

## Act: a flow

Write one script per flow in `.sandbox/flows/`. Git ignores that folder.

```ts
import { readyDemo } from "../../tests/sandbox/browser";
import { runFlow, visit } from "../../tests/sandbox/flow";

const main = async () => {
  const demo = await readyDemo();
  const courseId = demo.seeded.designerCourseId;
  await runFlow(
    { name: "assign-seat", out: process.argv[2], viewport: "mobile" },
    async ({ page, shot }) => {
      await visit(page, `/dashboard/courses/${courseId}/seats`);
      await shot("before");
      await page.getByPlaceholder("Name").fill("Nina Newlearner");
      await page.getByPlaceholder("Email address").fill("nina@acme.test");
      await page.getByRole("button", { name: "Assign seat" }).click();
      await page.getByText("Nina Newlearner").first().waitFor();
      await shot("after");
    },
  );
};

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
```

```sh
pnpm exec tsx .sandbox/flows/assign-seat.ts <absolute dir>   # about 2 s
```

- `page` is a Playwright page, logged in as `persona` (default `owner`). The run writes one `.webm` of the whole flow and a `<name>--failed.png` when a step throws.
- Wrap the flow in `main()`. tsx runs it as CommonJS, so top-level `await` fails.
- Navigate with `visit()`. It waits until the page is ready, like `sandbox:shots`.
- After a click, wait for the result you expect to see, then call `shot()`. Wait for the new text, not for the old element to go.
- Never add a fixed wait. When a wait times out, the selector or the app is wrong.
- The forms use placeholders, not labels. Find roles and names in the page first (`agent-browser snapshot` on one page is fine for that), then write the flow.
- When the flow proves behavior that must stay, turn it into a spec in `tests/e2e/`.

## Personas and data

| Persona    | Who                                                                                                     | Lands on                     |
| ---------- | ------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `sysadmin` | platform admin                                                                                          | `/admin`                     |
| `owner`    | admin of Acme Learning: two courses with seats, two learners, a paid and a draft invoice, an open quote | `/dashboard`                 |
| `member`   | user of Acme Learning, no admin rights                                                                  | `/dashboard`                 |
| `pending`  | admin of Newco, waiting for approval                                                                    | `/dashboard` (pending state) |
| `globex`   | owner of Globex University (USD), only in the `currency` scenario                                       | `/dashboard`                 |

- All passwords are `Sandbox-Passw0rd!`. Scripts use the persona's `cookie`; do not log in through the form (auth actions are rate limited per IP).
- `seeded` in `demo.json` has `organizationId`, `designerCourseId`, `architectureCourseId`, `laraLearnerId`, `leoLearnerId`, `quoteId` and `paidInvoiceId` (plus `globexOrganizationId` in `currency`). Ids change on every start and reset; read them from `demo.json`, never hard-code them.
- The owner has the onboarding tour on and no tour done. `/dashboard/organization/billing` opens the billing tour over the page.
- A flow changes the data. Run `pnpm sandbox reset [scenario]` before a flow that needs the seeded start, then read `demo.json` again.
- Checkout goes to the fake Stripe at `fakeServicesUrl`. It is safe to complete.

## Where things are

- Customer: `/dashboard`, `/dashboard/courses` (order under `/dashboard/courses/<id>/order`, seats under `.../seats`), `/dashboard/learners`, `/dashboard/organization` (settings, `billing`, `billing-history`, `members`, `quotes`), `/dashboard/profile`.
- Admin, as `sysadmin`: `/admin`, `/admin/courses`, `/admin/invoices`, `/admin/quotes`, `/admin/organizations` and `/admin/organizations/<id>/...`.
- Public API reference: `/api/v0/reference` (no login).

## Show it

Show the files in the thread with the `file-pr` skill's `evidence-page.py`. A path alone is not evidence.

## When it fails

- `start` fails or hangs: read `.sandbox/sandbox.log`.
- Never `pnpm sandbox stop` or `reset` a sandbox you did not start. Other sessions in the same checkout may use it.
