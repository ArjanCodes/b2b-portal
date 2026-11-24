import { type Model, type Transition, update } from "./checker";
import type { Variant } from "./seat-assignment";

type LineId = "l1" | "l2";
type CourseId = "c1" | "c2";
type LineClaim = "absent" | "claimed" | "fulfilled";
type FaultKind = "throw" | "crash";

type At =
  | "claimInvoiceLine"
  | "isInvoiceLineFulfilled"
  | "products.retrieve"
  | "createMissingSeatsForCourse(count)"
  | "createMissingSeatsForCourse(createMany)"
  | "createEmptySeatsForCourse"
  | "sendSeatsAvailableEmail"
  | "markInvoiceLineFulfilled"
  | "releaseInvoiceLine"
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
};

export type FulfillmentState = {
  seats: Partial<Record<CourseId, number>>;
  emails: Partial<Record<LineId, number>>;
  claims: Partial<Record<LineId, LineClaim>>;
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
  maxAttempts: number;
  faults: number;
  faultKinds: FaultKind[];
  overlappingDeliveries: boolean;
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

export const fulfillmentModel = (
  scenario: FulfillmentScenario,
  variant: Variant,
): Model<FulfillmentState> => {
  const lineAt = (index: number) => scenario.lines[index];
  const firstStep: At =
    variant === "current" ? "claimInvoiceLine" : "products.retrieve";

  const deliverySteps = (state: FulfillmentState, index: number): Step[] => {
    const delivery = state.deliveries[index];
    const line = lineAt(delivery.line);
    const name = `delivery ${delivery.attempt}`;
    const where = line ? `${line.id}` : "invoice";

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
      if (variant === "pre-8742afc" || !own.everyLineFulfilled) {
        respond(own, 200);
        return;
      }
      goto(own, "claimInvoiceFulfilledMarker", own.line);
    };

    const canFault = state.faultsLeft > 0;
    const faults: Step[] = [];
    if (canFault && scenario.faultKinds.includes("crash")) {
      faults.push({
        step: `${name}: process crashes before ${delivery.at} (${where})`,
        next: update(state, (draft) => {
          draft.faultsLeft--;
          draft.deliveries.splice(index, 1);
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

    switch (delivery.at) {
      case "claimInvoiceLine": {
        const claim = state.claims[line.id] ?? "absent";
        return [
          step(
            `claimInvoiceLine(${line.id}) ${claim === "absent" ? "won" : `lost (${claim})`}`,
            (draft, own) => {
              if (claim === "absent") {
                draft.claims[line.id] = "claimed";
                goto(own, "products.retrieve");
              } else {
                goto(own, "isInvoiceLineFulfilled");
              }
            },
          ),
          ...throws(", responds 400", (_, own) => respond(own, 400)),
          ...faults,
        ];
      }
      case "isInvoiceLineFulfilled": {
        const fulfilled = state.claims[line.id] === "fulfilled";
        return [
          step(
            `isInvoiceLineFulfilled(${line.id}) is ${fulfilled}${fulfilled ? "" : ", skips the line as held elsewhere"}`,
            (_, own) => {
              if (!fulfilled) own.everyLineFulfilled = false;
              nextLine(own);
            },
          ),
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
                  ? "createMissingSeatsForCourse(count)"
                  : "createEmptySeatsForCourse",
              ),
          ),
          ...(variant === "current" ? releaseOnThrow : legacyThrow),
          ...faults,
        ];
      case "createMissingSeatsForCourse(count)": {
        const missing = line.quantity - (state.seats[line.course] ?? 0);
        return [
          step(
            `createMissingSeatsForCourse(${line.course}) counts ${state.seats[line.course] ?? 0}, missing ${missing}`,
            (_, own) => {
              if (missing < 1) {
                goto(own, "sendSeatsAvailableEmail");
                return;
              }
              own.missing = missing;
              goto(own, "createMissingSeatsForCourse(createMany)");
            },
          ),
          ...faults,
        ];
      }
      case "createMissingSeatsForCourse(createMany)":
      case "createEmptySeatsForCourse": {
        const count =
          delivery.at === "createEmptySeatsForCourse"
            ? line.quantity
            : delivery.missing;
        const steps: Step[] = [
          step(
            `seat.createMany inserts ${count} for ${line.course}`,
            (draft, own) => {
              draft.seats[line.course] =
                (draft.seats[line.course] ?? 0) + count;
              goto(
                own,
                variant === "current"
                  ? "sendSeatsAvailableEmail"
                  : "invoices.update",
              );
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
                  if (variant === "current") goto(own, "releaseInvoiceLine");
                  else respond(own, 400);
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
            if (variant === "current") goto(own, "markInvoiceLineFulfilled");
            else nextLine(own);
          }),
          ...(variant === "current" ? releaseOnThrow : legacyThrow),
          ...faults,
        ];
      case "markInvoiceLineFulfilled":
        return [
          step(`markInvoiceLineFulfilled(${line.id})`, (draft, own) => {
            draft.claims[line.id] = "fulfilled";
            nextLine(own);
          }),
          ...releaseOnThrow,
          ...faults,
        ];
      case "releaseInvoiceLine":
        return [
          step(
            `releaseInvoiceLine(${line.id}), rethrows, responds 400`,
            (draft, own) => {
              draft.claims[line.id] = "absent";
              respond(own, 400);
            },
          ),
          ...faults,
        ];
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
          ...throws(", responds 400", (_, own) => respond(own, 400)),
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

  const stripeSteps = (state: FulfillmentState): Step[] => {
    const mayDeliver =
      !state.acked &&
      state.attempts < scenario.maxAttempts &&
      (scenario.overlappingDeliveries || state.deliveries.length === 0);
    if (!mayDeliver) return [];
    const attempt = state.attempts + 1;
    return [
      {
        step: `Stripe delivers invoice.paid (attempt ${attempt}, snapshot metadata.fulfilled unset)`,
        next: update(state, (draft) => {
          draft.attempts = attempt;
          draft.deliveries.push({
            attempt,
            at: firstStep,
            line: 0,
            missing: 0,
            status: 200,
            everyLineFulfilled: true,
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
      markedBy: null,
      metadataFulfilled: false,
      acked: false,
      attempts: 0,
      faultsLeft: scenario.faults,
      deliveries: [],
    },
    next: (state) => [
      ...stripeSteps(state),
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
        .map((line) => `${line.id}=${state.claims[line.id] ?? "absent"}`)
        .join(", ")}; emails ${scenario.lines
        .map((line) => `${line.id}=${state.emails[line.id] ?? 0}`)
        .join(
          ", ",
        )}; metadata.fulfilled=${state.metadataFulfilled}; Stripe ${state.acked ? "got 200 and stopped" : `stopped after ${state.attempts} attempts`}`,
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
    maxAttempts: 2,
    faults: 1,
    faultKinds: ["throw"],
    overlappingDeliveries: false,
  },
  {
    name: "crash-mid-delivery",
    story:
      "invoice.paid for two lines; the process dies once between any two steps, and Stripe redelivers after the timeout.",
    lines: twoCourses,
    maxAttempts: 2,
    faults: 1,
    faultKinds: ["crash"],
    overlappingDeliveries: false,
  },
  {
    name: "overlapping-redelivery",
    story:
      "Stripe redelivers invoice.paid while the first delivery still runs, and one step throws once.",
    lines: twoCourses,
    maxAttempts: 2,
    faults: 1,
    faultKinds: ["throw"],
    overlappingDeliveries: true,
  },
  {
    name: "same-course-lines",
    story:
      "An invoice with two lines for the same course, as a hand-built Stripe invoice can have; no faults.",
    lines: [
      { id: "l1", course: "c1", quantity: 2 },
      { id: "l2", course: "c1", quantity: 1 },
    ],
    maxAttempts: 1,
    faults: 0,
    faultKinds: [],
    overlappingDeliveries: false,
  },
];
