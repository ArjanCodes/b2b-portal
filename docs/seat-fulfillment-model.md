# Seat and fulfillment model: scope

`pnpm test:models` checks every interleaving of a small model, not the code itself. This page lists what the model leaves out and why. The model is in `tests/models/` (`seat-assignment.ts` and `invoice-fulfillment.ts`). Update it there when the code it mirrors changes.

## Why a hand-written checker, not TLA+

TLC needs a Java runtime on every developer machine and in CI. The state spaces here are a few thousand states, so a breadth-first search in TypeScript finds the same shortest counterexamples in under a second with no new dependency. The replayed pre-8742afc bugs prove the checker can fail.

## Abstractions

- One MongoDB statement is one atomic step. MongoDB applies a single-document write atomically, and every seat and ledger claim is one such write. `createMany` outside a transaction is the exception: it can insert part of its batch and then throw, and the model includes that.
- `fulfillClaimedInvoiceLine` is one transaction, modeled as two steps: the fence write, which locks the line row, and the commit. A takeover waits while the lock is held. A throw or crash before the commit writes nothing.
- Time is a step. In the takeover scenarios a lease can expire at any moment, even while its delivery still runs. Stripe's last attempt comes only after every delivery has ended and every lease has expired: Stripe retries for 3 days and the lease is 10 minutes.
- One course and one organization. Tenant scoping is a filter on every query, so a second tenant adds states but no new orders of steps.
- Seat expiry, the undo grace period and `durationDays` are left out. They decide whether a step is allowed, not when it runs against another request.
- The Stripe event snapshot always says `metadata.fulfilled` is unset. Stripe builds the event payload once and resends the same payload, so the short-circuit in `handleInvoiceFulfillment` never fires on a redelivery.
- `ensureInvoiceFulfillment` and the organization and policy lookups are left out. They write nothing a later step reads, except the ledger row, which always exists before a marker claim.
- A Kajabi grant is modeled as `ok`, `rejected`, `thrown`, or `appliedButLost` (Kajabi applied it, the response was lost). `grantOffer` turns a thrown fetch into `{ success: false }`, so `rejected` and `thrown` differ only where the code treats them differently.
- Stripe retries are bounded to two or three attempts and one fault per run. "Stripe stops redelivering" means it got a 2xx or ran out of attempts.
- The learners an API order names (`order-learners-*` scenarios, issue #431) are written before the invoice is finalized, so every delivery reads them. Their seat claim (`claimSeatById` on the learner's paired seat, then the re-read when it fails) is one step: nothing releases that seat in between. A grant that fails or whose response is lost counts as failed, and the delivery answers 400. Nobody else assigns the invoice's seats in these scenarios; the code skips a learner whose seat went to someone else.

## Invoice line claim lifecycle

```mermaid
stateDiagram-v2
  [*] --> absent
  absent --> claimed: claimInvoiceLine inserts the row
  claimed --> claimed: lease expired, a later delivery takes it over
  claimed --> fulfilled: fulfillClaimedInvoiceLine commits, fenced on the claim
  claimed --> absent: releaseInvoiceLine after a throw, fenced on the claim
  note right of claimed
    A delivery that finds the line claimed
    and the lease live answers 400
  end note
```

Only the current owner of a claim can commit the line's seats, so a delivery that was slow, not dead, cannot add seats after a takeover. Rows from before the lease have no `claimedAt` and lease from `createdAt`.
