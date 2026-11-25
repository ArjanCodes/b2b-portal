---
name: verify-seat-fulfillment-model
description: Model-check seat claims and Stripe invoice fulfillment in b2b-portal. Use when a change touches seat assignment, seat release, revoke, empty-seat deletion, Kajabi grants, the invoice.paid webhook, or the invoice fulfillment ledger, or when a run of `pnpm test:models` fails.
---

# Verify the seat and fulfillment model

`tests/models/` holds a small explicit-state model checker and two models of the money path. The checker tries every order of steps between concurrent requests, Stripe redeliveries, Kajabi failures, thrown errors and process crashes, within small bounds. Unit and e2e tests check a few orders. This checks all of them.

## What it proves

Seat model (`tests/models/seat-assignment.ts`), checked when every request has finished:

- `AccessHasSeat`: every learner with Kajabi access holds a seat. Harm if broken: a learner gets the course without a paid seat (issue #114).
- `SeatHasAccess`: every seat holder has Kajabi access. Harm: a paid seat sits on a learner who never got the course (issue #115).
- `OneSeatPerLearner`: no learner holds two seats in one course. Harm: the customer loses a paid seat.
- `FailedLeavesNothing`: a learner a request reports as failed holds no seat that request claimed. Harm: the admin sees a failure that is not true (issue #115).

Fulfillment model (`tests/models/invoice-fulfillment.ts`):

- `NoExtraSeats` (every state): no course gets more seats from an invoice than it paid for. Harm: free seats (issue #109).
- `MarkerMeansMinted` (every state): `metadata.fulfilled` is set only when every paid seat exists (issue #76).
- `PaidSeatsMinted` (when Stripe stops redelivering): every paid seat exists. Harm: the customer paid and has no seats.
- `OneEmailPerLine` (every state): the seats-available email goes out at most once per line.

Each scenario runs two variants. `current` mirrors the code at the sync commit. `pre-8742afc` mirrors the code before PR #128 and must keep failing: that proves the check can fail.

## Coverage record

Sync commit: `6653406`. The model was last confirmed to describe these files at that commit:

| Model step | Code |
|---|---|
| `getSeatById`, `claimSeatById`, `grantStripeOffer`, `updateSeatById(release)` | `adminAssignSeatAction` in `src/features/seats/actions.ts`, `claimAndGrantSeat` in `src/features/seats/core.ts`, `claimSeatById` in `src/features/seats/db.ts` |
| `getSeatsForCourse`, per-learner claim loop | `assignSeatsToCourse`, `assignSeats`, `assignSeatFromCandidates` in `src/features/seats/core.ts`, `assignSeatToLearnerAction` and `unassignSeatFromLearnerAction` in `src/features/learners/actions.ts` |
| `revokeSeat` steps | `revokeSeat` in `src/features/seats/actions.ts`, `unassignSeat` in `src/features/seats/core.ts` |
| `deleteSeatsAction` steps | `deleteSeatsAction` in `src/features/seats/actions.ts`, `deleteSeatsByIds` in `src/features/seats/db.ts` |
| grant and revoke outcomes | `grantStripeOffer`, `revokeStripeOffer` in `src/features/seats/offer-fulfillment.ts`, `grantOffer`, `revokeOffer` in `src/lib/integrations/kajabi.ts` |
| delivery steps, line claim lease and takeover, fenced seat transaction, marker | `fulfillInvoiceSeats` in `src/features/billing/core.ts`, every export of `src/features/billing/db.ts` (`INVOICE_LINE_LEASE_MS`, `claimInvoiceLine`, `fulfillClaimedInvoiceLine`, `releaseInvoiceLine`), `createMissingSeatsForCourse` in `src/features/seats/db.ts` |
| HTTP status Stripe sees | `handleInvoiceFulfillment` in `src/features/billing/api.ts`, `POST` in `src/app/api/stripe/route.ts` |

To see whether a change needs this skill:

```sh
git diff --name-only 6653406 -- src/features/learners/actions.ts src/features/seats/actions.ts src/features/seats/core.ts src/features/seats/db.ts src/features/seats/offer-fulfillment.ts src/lib/integrations/kajabi.ts src/features/billing/core.ts src/features/billing/db.ts src/features/billing/api.ts src/app/api/stripe/route.ts
```

If it lists a file and the diff touches a function in the table, recheck the model.

## Run it

- `pnpm test:models`: all scenarios, both variants. Exit 0 means every verdict matches its expectation. CI runs the same command.
- `pnpm test:models --variant current --trace`: print the shortest trace for every violation.
- `pnpm test:models --scenario crash-mid-delivery --trace`: one scenario.

A line reads `ok  PaidSeatsMinted: VIOLATED (open (high): ...)` when a known finding still reproduces, and `FAIL` when a verdict differs from `expected` in `tests/models/verify.ts`. A `FAIL` prints its trace.

## Real bug or modeling error

Each trace step names the function it stands for. Walk the trace against the code, one step at a time:

1. Can the code take each step in that order? One model step is one database statement or one external call. Two awaits in the code are two steps.
2. Does the end state follow? If yes, it is a real bug. Report it with the trace in these words. Do not weaken the property or remove the step to make it pass, and do not change app code unless asked.
3. If the code cannot take a step (a guard the model lacks, a statement the model splits wrongly), the model is wrong. Fix the model, then rerun.

`The expected violation no longer reproduces` means the code was fixed or the model drifted. If a real fix landed, delete that expectation in `tests/models/verify.ts`. If not, find the drift.

## Update the model after an intended change

1. Change the step functions for the variant `current` so each step matches the new code. Keep `pre-8742afc` as it is.
2. Run `pnpm test:models --variant current --trace` and read every new violation as above.
3. Update `expected` in `tests/models/verify.ts` only for verdicts you confirmed against the code.
4. Move the sync commit in this file to the commit you checked, and only after you confirmed every row of the coverage table still matches.

## Bounds and what is left out

Two seats, three learners, at most three concurrent requests, two invoice lines, up to three Stripe deliveries, one injected fault per run. Bugs that need more actors or more faults are not covered. `docs/seat-fulfillment-model.md` lists what the model abstracts away.

## Open findings at the sync commit

Listed in `findings` in `tests/models/verify.ts`. The checker keeps them as expected violations so CI stays green and the next fix shows up as "no longer reproduces".
