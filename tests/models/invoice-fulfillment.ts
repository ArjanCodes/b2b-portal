import { type Model, type Transition, update } from "./checker";
import type { Variant } from "./seat-assignment";

type LineId = "l1" | "l2";
type CourseId = "c1" | "c2";
type LearnerId = "L1" | "L2";
type FaultKind = "throw" | "crash";

type LineClaim =
  | { status: "claimed"; owner: number; expired: boolean; txOpen: boolean }
  | { status: "fulfilled" };

type At =
  | "claimInvoiceLine(create)"
  | "claimInvoiceLine(takeover)"
  | "claimInvoiceLine(read)"
  | "products.retrieve"
  | "fulfillClaimedInvoiceLine(fence)"
  | "fulfillClaimedInvoiceLine(commit)"
  | "createEmptySeatsForCourse"
  | "sendSeatsAvailableEmail"
  | "releaseInvoiceLine"
  | "claimSeatById"
  | "grantStripeOffer"
  | "claimInvoiceFulfilledMarker"
  | "invoices.update"
  | "releaseInvoiceFulfilledMarker"
  | "respond";

type Delivery = {
  attempt: number;
  at: At;
  line: number;
  missing: number;
  status: 200 | 400;
  everyLineFulfilled: boolean;
  learner: number;
  grantFailed: boolean;
};

export type FulfillmentState = {
  seats: Partial<Record<CourseId, number>>;
  emails: Partial<Record<LineId, number>>;
  claims: Partial<Record<LineId, LineClaim>>;
  holders: Partial<Record<number, LearnerId>>;
  access: LearnerId[];
  markedBy: number | null;
  metadataFulfilled: boolean;
  acked: boolean;
  attempts: number;
  faultsLeft: number;
  deliveries: Delivery[];
};

export type FulfillmentScenario = {
  name: string;
  story: string;
  lines: { id: LineId; course: CourseId; quantity: number }[];
  /** The learners the order named, paired in order with the first line's seats. */
  learners: LearnerId[];
  maxAttempts: number;
  faults: number;
  faultKinds: FaultKind[];
  overlappingDeliveries: boolean;
  leaseExpiresAnytime: boolean;
};

type Step = Transition<FulfillmentState>;

const owed = (scenario: FulfillmentScenario) => {
  const total: Partial<Record<CourseId, number>> = {};
  for (const line of scenario.lines) {
    total[line.course] = (total[line.course] ?? 0) + line.quantity;
  }
  return Object.entries(total) as [CourseId, number][];
};

const fullyMinted = (state: FulfillmentState, scenario: FulfillmentScenario) =>
  owed(scenario).every(
    ([course, quantity]) => (state.seats[course] ?? 0) >= quantity,
  );

const describeClaim = (claim: LineClaim | undefined) => {
  if (!claim) return "absent";
  if (claim.status === "fulfilled") return "fulfilled";
  return `claimed by ${claim.owner}${claim.expired ? " (lease expired)" : ""}${claim.txOpen ? " (tx open)" : ""}`;
};

export const fulfillmentModel = (
  scenario: FulfillmentScenario,
  variant: Variant,
): Model<FulfillmentState> => {
  const lineAt = (index: number) => scenario.lines[index];
  const firstStep: At =
    variant === "current" ? "claimInvoiceLine(create)" : "products.retrieve";

  const deliverySteps = (state: FulfillmentState, index: number): Step[] => {
    const delivery = state.deliveries[index];
    const line = lineAt(delivery.line);
    const name = `delivery ${delivery.attempt}`;
    const learner = scenario.learners[delivery.learner];
    const where =
      delivery.at === "claimSeatById" || delivery.at === "grantStripeOffer"
        ? learner
        : line
          ? `${line.id}`
          : "invoice";
    const claim = line ? state.claims[line.id] : undefined;
    const ownsClaim =
      claim?.status === "claimed" && claim.owner === delivery.attempt;

    const step = (
      label: string,
      change: (draft: FulfillmentState, own: Delivery) => void,
    ): Step => ({
      step: `${name}: ${label}`,
      next: update(state, (draft) => change(draft, draft.deliveries[index])),
    });

    const goto = (own: Delivery, at: At, lineIndex = own.line) => {
      own.at = at;
      own.line = lineIndex;
    };

    const respond = (own: Delivery, status: 200 | 400) => {
      own.at = "respond";
      own.status = status;
    };

    const nextLine = (own: Delivery) => {
      if (own.line + 1 < scenario.lines.length) {
        goto(own, firstStep, own.line + 1);
        return;
      }
      if (variant === "pre-8742afc") {
        respond(own, 200);
        return;
      }
      if (!own.everyLineFulfilled) {
        respond(own, 400);
        return;
      }
      if (scenario.learners.length > 0) {
        own.learner = 0;
        goto(own, "claimSeatById", own.line);
        return;
      }
      goto(own, "claimInvoiceFulfilledMarker", own.line);
    };

    const nextLearner = (own: Delivery) => {
      if (own.learner + 1 < scenario.learners.length) {
        own.learner++;
        goto(own, "claimSeatById");
        return;
      }
      if (own.grantFailed) {
        respond(own, 400);
        return;
      }
      goto(own, "claimInvoiceFulfilledMarker");
    };

    const canFault = state.faultsLeft > 0;
    const faults: Step[] = [];
    if (canFault && scenario.faultKinds.includes("crash")) {
      faults.push({
        step: `${name}: process crashes before ${delivery.at} (${where})`,
        next: update(state, (draft) => {
          draft.faultsLeft--;
          draft.deliveries.splice(index, 1);
          for (const held of Object.values(draft.claims)) {
            if (held?.status === "claimed" && held.owner === delivery.attempt) {
              held.txOpen = false;
            }
          }
        }),
      });
    }
    const throws = (
      label: string,
      change: (draft: FulfillmentState, own: Delivery) => void,
    ): Step[] =>
      canFault && scenario.faultKinds.includes("throw")
        ? [
            step(`${delivery.at} (${where}) throws${label}`, (draft, own) => {
              draft.faultsLeft--;
              change(draft, own);
            }),
          ]
        : [];

    const releaseOnThrow = throws("", (_, own) =>
      goto(own, variant === "current" ? "releaseInvoiceLine" : "respond"),
    );
    const legacyThrow = throws(", responds 400", (_, own) => respond(own, 400));
    const respondOnThrow = throws(", responds 400", (_, own) =>
      respond(own, 400),
    );

    switch (delivery.at) {
      case "claimInvoiceLine(create)":
        return [
          step(
            `claimInvoiceLine(${line.id}) insert ${claim ? `fails (${describeClaim(claim)})` : "won"}`,
            (draft, own) => {
              if (claim) {
                goto(own, "claimInvoiceLine(takeover)");
                return;
              }
              draft.claims[line.id] = {
                status: "claimed",
                owner: own.attempt,
                expired: false,
                txOpen: false,
              };
              goto(own, "products.retrieve");
            },
          ),
          ...respondOnThrow,
          ...faults,
        ];
      case "claimInvoiceLine(takeover)": {
        if (claim?.status === "claimed" && claim.txOpen) return faults;
        const expired = claim?.status === "claimed" && claim.expired;
        return [
          step(
            `claimInvoiceLine(${line.id}) takeover ${expired ? `won from ${describeClaim(claim)}` : `matches nothing (${describeClaim(claim)})`}`,
            (draft, own) => {
              if (!expired) {
                goto(own, "claimInvoiceLine(read)");
                return;
              }
              draft.claims[line.id] = {
                status: "claimed",
                owner: own.attempt,
                expired: false,
                txOpen: false,
              };
              goto(own, "products.retrieve");
            },
          ),
          ...respondOnThrow,
          ...faults,
        ];
      }
      case "claimInvoiceLine(read)": {
        const fulfilled = claim?.status === "fulfilled";
        return [
          step(
            `claimInvoiceLine(${line.id}) reads ${describeClaim(claim)}${fulfilled ? ", skips the line" : ", the line is held elsewhere"}`,
            (_, own) => {
              if (!fulfilled) own.everyLineFulfilled = false;
              nextLine(own);
            },
          ),
          ...respondOnThrow,
          ...faults,
        ];
      }
      case "products.retrieve":
        return [
          step(
            `products.retrieve and getCourseByStripeId (${line.id})`,
            (_, own) =>
              goto(
                own,
                variant === "current"
                  ? "fulfillClaimedInvoiceLine(fence)"
                  : "createEmptySeatsForCourse",
              ),
          ),
          ...(variant === "current" ? releaseOnThrow : legacyThrow),
          ...faults,
        ];
      case "fulfillClaimedInvoiceLine(fence)": {
        if (!ownsClaim) {
          return [
            step(
              `fulfillClaimedInvoiceLine(${line.id}) fence fails (${describeClaim(claim)}), tx aborts`,
              (_, own) => goto(own, "releaseInvoiceLine"),
            ),
            ...faults,
          ];
        }
        const missing = line.quantity - (state.seats[line.course] ?? 0);
        return [
          step(
            `fulfillClaimedInvoiceLine(${line.id}) fence holds, tx counts ${state.seats[line.course] ?? 0} seats for ${line.course}`,
            (draft, own) => {
              const held = draft.claims[line.id];
              if (held?.status === "claimed") held.txOpen = true;
              own.missing = Math.max(missing, 0);
              goto(own, "fulfillClaimedInvoiceLine(commit)");
            },
          ),
          ...releaseOnThrow,
          ...faults,
        ];
      }
      case "fulfillClaimedInvoiceLine(commit)":
        return [
          step(
            `fulfillClaimedInvoiceLine(${line.id}) commits ${delivery.missing} seats for ${line.course} and the fulfilled mark`,
            (draft, own) => {
              draft.seats[line.course] =
                (draft.seats[line.course] ?? 0) + own.missing;
              draft.claims[line.id] = { status: "fulfilled" };
              goto(own, "sendSeatsAvailableEmail");
            },
          ),
          ...throws(", tx aborts", (draft, own) => {
            const held = draft.claims[line.id];
            if (held?.status === "claimed") held.txOpen = false;
            goto(own, "releaseInvoiceLine");
          }),
          ...faults,
        ];
      case "createEmptySeatsForCourse": {
        const count = line.quantity;
        const steps: Step[] = [
          step(
            `seat.createMany inserts ${count} for ${line.course}`,
            (draft, own) => {
              draft.seats[line.course] =
                (draft.seats[line.course] ?? 0) + count;
              goto(own, "invoices.update");
            },
          ),
        ];
        if (canFault && scenario.faultKinds.includes("throw")) {
          for (let inserted = 0; inserted < count; inserted++) {
            steps.push(
              step(
                `seat.createMany inserts ${inserted} of ${count} for ${line.course}, then throws`,
                (draft, own) => {
                  draft.faultsLeft--;
                  draft.seats[line.course] =
                    (draft.seats[line.course] ?? 0) + inserted;
                  respond(own, 400);
                },
              ),
            );
          }
        }
        return [...steps, ...faults];
      }
      case "sendSeatsAvailableEmail":
        return [
          step(`sendSeatsAvailableEmail (${line.id})`, (draft, own) => {
            draft.emails[line.id] = (draft.emails[line.id] ?? 0) + 1;
            nextLine(own);
          }),
          ...(variant === "current" ? releaseOnThrow : legacyThrow),
          ...faults,
        ];
      case "releaseInvoiceLine":
        return [
          step(
            `releaseInvoiceLine(${line.id}) ${ownsClaim ? "deletes its claim" : `matches nothing (${describeClaim(claim)})`}, rethrows, responds 400`,
            (draft, own) => {
              if (ownsClaim) delete draft.claims[line.id];
              respond(own, 400);
            },
          ),
          ...throws(", rethrows, responds 400", (_, own) => respond(own, 400)),
          ...faults,
        ];
      case "claimSeatById": {
        const seat = delivery.learner;
        const course = scenario.lines[0].course;
        const exists = (state.seats[course] ?? 0) > seat;
        const holder = state.holders[seat];
        const pairs = exists && (holder === undefined || holder === learner);
        return [
          step(
            `claimSeatById(seat ${seat}, ${learner}) ${!exists ? "finds no seat, skips the learner" : holder === undefined ? "won" : holder === learner ? `finds it held by ${learner}, grants again` : `finds it held by ${holder}, skips the learner`}`,
            (draft, own) => {
              if (!pairs) {
                nextLearner(own);
                return;
              }
              draft.holders[seat] = learner;
              goto(own, "grantStripeOffer");
            },
          ),
          ...respondOnThrow,
          ...faults,
        ];
      }
      case "grantStripeOffer": {
        const grant = (draft: FulfillmentState) => {
          if (!draft.access.includes(learner)) draft.access.push(learner);
        };
        return [
          step(`grantStripeOffer(${learner}) ok`, (draft, own) => {
            grant(draft);
            nextLearner(own);
          }),
          ...throws(" or fails, counted as failed", (_, own) => {
            own.grantFailed = true;
            nextLearner(own);
          }),
          ...throws(
            ": Kajabi applied it but the response was lost, counted as failed",
            (draft, own) => {
              grant(draft);
              own.grantFailed = true;
              nextLearner(own);
            },
          ),
          ...faults,
        ];
      }
      case "claimInvoiceFulfilledMarker": {
        const free = state.markedBy === null;
        return [
          step(
            `claimInvoiceFulfilledMarker ${free ? "won" : "lost, responds 200"}`,
            (draft, own) => {
              if (!free) {
                respond(own, 200);
                return;
              }
              draft.markedBy = own.attempt;
              goto(own, "invoices.update");
            },
          ),
          ...respondOnThrow,
          ...faults,
        ];
      }
      case "invoices.update":
        return [
          step(
            `invoices.update sets metadata.fulfilled${variant === "pre-8742afc" ? ` inside the line loop (after ${line.id})` : ""}`,
            (draft, own) => {
              draft.metadataFulfilled = true;
              if (variant === "current") respond(own, 200);
              else goto(own, "sendSeatsAvailableEmail");
            },
          ),
          ...(variant === "current"
            ? throws("", (_, own) => goto(own, "releaseInvoiceFulfilledMarker"))
            : legacyThrow),
          ...faults,
        ];
      case "releaseInvoiceFulfilledMarker":
        return [
          step(
            "releaseInvoiceFulfilledMarker, rethrows, responds 400",
            (draft, own) => {
              if (draft.markedBy === own.attempt) draft.markedBy = null;
              respond(own, 400);
            },
          ),
          ...faults,
        ];
      case "respond":
        return [
          step(`route responds ${delivery.status}`, (draft) => {
            if (delivery.status === 200) draft.acked = true;
            draft.deliveries.splice(index, 1);
          }),
          ...faults,
        ];
    }
  };

  const leaseSteps = (state: FulfillmentState): Step[] =>
    scenario.leaseExpiresAnytime
      ? scenario.lines.flatMap((line) => {
          const claim = state.claims[line.id];
          if (claim?.status !== "claimed" || claim.expired) return [];
          return [
            {
              step: `lease on ${line.id} expires (${describeClaim(claim)})`,
              next: update(state, (draft) => {
                const held = draft.claims[line.id];
                if (held?.status === "claimed") held.expired = true;
              }),
            },
          ];
        })
      : [];

  const stripeSteps = (state: FulfillmentState): Step[] => {
    const attempt = state.attempts + 1;
    const last = attempt === scenario.maxAttempts;
    const mayDeliver =
      !state.acked &&
      attempt <= scenario.maxAttempts &&
      (state.deliveries.length === 0 ||
        (scenario.overlappingDeliveries && !last));
    if (!mayDeliver) return [];
    return [
      {
        step: `Stripe delivers invoice.paid (attempt ${attempt}${last ? ", the last: hours later, every lease expired" : ""}, snapshot metadata.fulfilled unset)`,
        next: update(state, (draft) => {
          draft.attempts = attempt;
          if (last) {
            for (const claim of Object.values(draft.claims)) {
              if (claim?.status === "claimed") claim.expired = true;
            }
          }
          draft.deliveries.push({
            attempt,
            at: firstStep,
            line: 0,
            missing: 0,
            status: 200,
            everyLineFulfilled: true,
            learner: 0,
            grantFailed: false,
          });
        }),
      },
    ];
  };

  return {
    init: {
      seats: {},
      emails: {},
      claims: {},
      holders: {},
      access: [],
      markedBy: null,
      metadataFulfilled: false,
      acked: false,
      attempts: 0,
      faultsLeft: scenario.faults,
      deliveries: [],
    },
    next: (state) => [
      ...stripeSteps(state),
      ...leaseSteps(state),
      ...state.deliveries.flatMap((_, index) => deliverySteps(state, index)),
    ],
    properties: [
      {
        name: "NoExtraSeats",
        meaning:
          "No course ever has more seats from this invoice than the invoice paid for.",
        scope: "always",
        holds: (state) =>
          owed(scenario).every(
            ([course, quantity]) => (state.seats[course] ?? 0) <= quantity,
          ),
      },
      {
        name: "MarkerMeansMinted",
        meaning:
          "Stripe metadata says fulfilled only when every paid seat exists.",
        scope: "always",
        holds: (state) =>
          !state.metadataFulfilled || fullyMinted(state, scenario),
      },
      {
        name: "PaidSeatsMinted",
        meaning:
          "Once Stripe stops redelivering, every paid seat exists: no failure blocks a retry.",
        scope: "end",
        holds: (state) => fullyMinted(state, scenario),
      },
      {
        name: "OneSeatPerLearner",
        meaning:
          "No learner the order named ever holds two of the invoice's seats.",
        scope: "always",
        holds: (state) => {
          const held = Object.values(state.holders);
          return new Set(held).size === held.length;
        },
      },
      {
        name: "LearnersAssigned",
        meaning:
          "Once Stripe stops redelivering, every learner the order named holds a seat and has Kajabi access. The pre-8742afc code had no such learners.",
        scope: "end",
        holds: (state) =>
          variant === "pre-8742afc" ||
          scenario.learners.every(
            (learner) =>
              Object.values(state.holders).includes(learner) &&
              state.access.includes(learner),
          ),
      },
      {
        name: "OneEmailPerLine",
        meaning: "The seats-available email goes out at most once per line.",
        scope: "always",
        holds: (state) =>
          scenario.lines.every((line) => (state.emails[line.id] ?? 0) <= 1),
      },
    ],
    describe: (state) =>
      `seats ${owed(scenario)
        .map(
          ([course, quantity]) =>
            `${course}=${state.seats[course] ?? 0}/${quantity}`,
        )
        .join(", ")}; line claims ${scenario.lines
        .map((line) => `${line.id}=${describeClaim(state.claims[line.id])}`)
        .join(", ")}; emails ${scenario.lines
        .map((line) => `${line.id}=${state.emails[line.id] ?? 0}`)
        .join(", ")}; seat holders ${
        Object.entries(state.holders)
          .map(([seat, learner]) => `${seat}=${learner}`)
          .join(", ") || "none"
      }; Kajabi access [${state.access.join(", ")}]; metadata.fulfilled=${state.metadataFulfilled}; Stripe ${state.acked ? "got 200 and stopped" : `stopped after ${state.attempts} attempts`}`,
  };
};

const twoCourses: FulfillmentScenario["lines"] = [
  { id: "l1", course: "c1", quantity: 2 },
  { id: "l2", course: "c2", quantity: 1 },
];

export const fulfillmentScenarios: FulfillmentScenario[] = [
  {
    name: "retry-after-error",
    story:
      "invoice.paid for two lines; any one step throws once, and Stripe redelivers after the 400 (issues #109, #76).",
    lines: twoCourses,
    learners: [],
    maxAttempts: 2,
    faults: 1,
    faultKinds: ["throw"],
    overlappingDeliveries: false,
    leaseExpiresAnytime: false,
  },
  {
    name: "crash-mid-delivery",
    story:
      "invoice.paid for two lines; the process dies once between any two steps, and Stripe redelivers after the timeout.",
    lines: twoCourses,
    learners: [],
    maxAttempts: 2,
    faults: 1,
    faultKinds: ["crash"],
    overlappingDeliveries: false,
    leaseExpiresAnytime: false,
  },
  {
    name: "overlapping-redelivery",
    story:
      "Stripe redelivers invoice.paid while the first delivery still runs, one step throws once, and a last retry comes later.",
    lines: twoCourses,
    learners: [],
    maxAttempts: 3,
    faults: 1,
    faultKinds: ["throw"],
    overlappingDeliveries: true,
    leaseExpiresAnytime: false,
  },
  {
    name: "lease-takeover",
    story:
      "The process dies once holding a line claim; a retry may come before or after the lease expires, and a last retry comes after (issue #254).",
    lines: twoCourses,
    learners: [],
    maxAttempts: 3,
    faults: 1,
    faultKinds: ["crash"],
    overlappingDeliveries: false,
    leaseExpiresAnytime: true,
  },
  {
    name: "slow-delivery-takeover",
    story:
      "A delivery is slow, not dead: its lease expires while it still runs, a redelivery takes its lines over, and one step throws or the process dies once (issue #254).",
    lines: twoCourses,
    learners: [],
    maxAttempts: 3,
    faults: 1,
    faultKinds: ["throw", "crash"],
    overlappingDeliveries: true,
    leaseExpiresAnytime: true,
  },
  {
    name: "same-course-lines",
    story:
      "An invoice with two lines for the same course, as a hand-built Stripe invoice can have; no faults.",
    lines: [
      { id: "l1", course: "c1", quantity: 2 },
      { id: "l2", course: "c1", quantity: 1 },
    ],
    learners: [],
    maxAttempts: 1,
    faults: 0,
    faultKinds: [],
    overlappingDeliveries: false,
    leaseExpiresAnytime: false,
  },
  {
    name: "order-learners-retry",
    story:
      "An API order named two learners for its two seats; any one step, a Kajabi grant included, throws once, and Stripe redelivers after the 400 (issue #431).",
    lines: [{ id: "l1", course: "c1", quantity: 2 }],
    learners: ["L1", "L2"],
    maxAttempts: 2,
    faults: 1,
    faultKinds: ["throw"],
    overlappingDeliveries: false,
    leaseExpiresAnytime: false,
  },
  {
    name: "order-learners-crash",
    story:
      "An API order named two learners; the process dies once between any two steps, and Stripe redelivers after the timeout (issue #431).",
    lines: [{ id: "l1", course: "c1", quantity: 2 }],
    learners: ["L1", "L2"],
    maxAttempts: 2,
    faults: 1,
    faultKinds: ["crash"],
    overlappingDeliveries: false,
    leaseExpiresAnytime: false,
  },
  {
    name: "order-learners-overlapping",
    story:
      "An API order named two learners; Stripe redelivers while the first delivery still runs, a lease may expire, one step throws or the process dies once, and a last retry comes later (issue #431).",
    lines: [{ id: "l1", course: "c1", quantity: 2 }],
    learners: ["L1", "L2"],
    maxAttempts: 3,
    faults: 1,
    faultKinds: ["throw", "crash"],
    overlappingDeliveries: true,
    leaseExpiresAnytime: true,
  },
];
