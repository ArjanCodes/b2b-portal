# Seat and fulfillment model: scope

`pnpm test:models` checks every interleaving of a small model, not the code itself. This page lists what the model leaves out and why. How to run and update it is in `.agents/skills/verify-seat-fulfillment-model/SKILL.md`.

## Why a hand-written checker, not TLA+

TLC needs a Java runtime on every developer machine and in CI. The state spaces here are a few thousand states, so a breadth-first search in TypeScript finds the same shortest counterexamples in under a second with no new dependency. The replayed pre-8742afc bugs prove the checker can fail.

## Abstractions

- One MongoDB statement is one atomic step. MongoDB applies a single-document write atomically, and every seat and ledger claim is one such write. `createMany` is the exception: it can insert part of its batch and then throw, and the model includes that.
- One course and one organization. Tenant scoping is a filter on every query, so a second tenant adds states but no new orders of steps.
- Seat expiry, the undo grace period and `durationDays` are left out. They decide whether a step is allowed, not when it runs against another request.
- The Stripe event snapshot always says `metadata.fulfilled` is unset. Stripe builds the event payload once and resends the same payload, so the short-circuit in `handleInvoiceFulfillment` never fires on a redelivery.
- `ensureInvoiceFulfillment` and the organization and policy lookups are left out. They write nothing a later step reads, except the ledger row, which always exists before a marker claim.
- A Kajabi grant is modeled as `ok`, `rejected`, `thrown`, or `appliedButLost` (Kajabi applied it, the response was lost). `grantOffer` turns a thrown fetch into `{ success: false }`, so `rejected` and `thrown` differ only where the code treats them differently.
- Stripe retries are bounded to two attempts and one fault per run. "Stripe stops redelivering" means it got a 2xx or ran out of attempts.

## Invoice line claim lifecycle

```mermaid
stateDiagram-v2
  [*] --> absent
  absent --> claimed: claimInvoiceLine wins
  claimed --> fulfilled: markInvoiceLineFulfilled
  claimed --> absent: releaseInvoiceLine after a throw
  claimed --> claimed: process crash, no release
  note right of claimed
    A redelivery that finds the line claimed
    skips it and answers 200
  end note
```

The self-loop on `claimed` is the open finding: a crash leaves the claim held forever, and every later delivery skips the line and acknowledges the event.
