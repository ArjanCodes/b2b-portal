import { parseArgs } from "node:util";
import { type CheckResult, check, type Violation } from "./checker";
import {
  type FulfillmentScenario,
  fulfillmentModel,
  fulfillmentScenarios,
} from "./invoice-fulfillment";
import {
  type SeatScenario,
  seatModel,
  seatScenarios,
  type Variant,
} from "./seat-assignment";

type Expected = Partial<Record<string, string>>;

const findings = {
  deleteRace:
    "open (medium): deleteSeatsAction deletes by id after a stale read",
  revokeIgnored:
    "open (medium): revokeSeat and unassignSeat ignore a failed Kajabi revoke",
  doubleSubmit:
    "open (medium): concurrent bulk requests give one learner two seats",
  sameCourseLines:
    "open (medium): two invoice lines for one course mint only the larger quantity",
  revokeDuringGrant:
    "open (low): revokeSeat between claim and grant frees a seat whose grant then lands",
  lostGrantResponse:
    "open (low): a grant Kajabi applied but whose response was lost releases the seat",
};

const replays = {
  i114: "replay: #114 read-grant-write double booking",
  i115: "replay: #115 a failed grant leaves the seat on a learner without access",
  i115batch: "replay: #115 Promise.all reports failure for granted learners",
  i109: "replay: #109 redelivery mints the seats again",
  i76: "replay: #76 marker written inside the line loop",
  i109email: "replay: #109 redelivery resends the email",
};

type Case = {
  model: "seat-assignment" | "invoice-fulfillment";
  scenario: SeatScenario | FulfillmentScenario;
  expected: Record<Variant, Expected>;
  run: (variant: Variant) => CheckResult;
};

const seatCase = (name: string, expected: Record<Variant, Expected>): Case => {
  const scenario = seatScenarios.find((s) => s.name === name);
  if (!scenario) throw new Error(`Unknown seat scenario ${name}`);
  return {
    model: "seat-assignment",
    scenario,
    expected,
    run: (variant) => check(seatModel(scenario, variant)),
  };
};

const fulfillmentCase = (
  name: string,
  expected: Record<Variant, Expected>,
): Case => {
  const scenario = fulfillmentScenarios.find((s) => s.name === name);
  if (!scenario) throw new Error(`Unknown fulfillment scenario ${name}`);
  return {
    model: "invoice-fulfillment",
    scenario,
    expected,
    run: (variant) => check(fulfillmentModel(scenario, variant)),
  };
};

const cases: Case[] = [
  seatCase("admin-vs-admin", {
    current: {},
    "pre-8742afc": { AccessHasSeat: replays.i114 },
  }),
  seatCase("admin-vs-bulk", {
    current: {},
    "pre-8742afc": {
      AccessHasSeat: replays.i114,
      SeatHasAccess: replays.i115,
      FailedLeavesNothing: replays.i115batch,
    },
  }),
  seatCase("bulk-grant-failure", {
    current: {},
    "pre-8742afc": {
      SeatHasAccess: replays.i115,
      FailedLeavesNothing: replays.i115batch,
    },
  }),
  seatCase("double-submit-bulk", {
    current: { OneSeatPerLearner: findings.doubleSubmit },
    "pre-8742afc": {},
  }),
  seatCase("delete-vs-assign", {
    current: { AccessHasSeat: findings.deleteRace },
    "pre-8742afc": { AccessHasSeat: findings.deleteRace },
  }),
  seatCase("revoke-failure", {
    current: { AccessHasSeat: findings.revokeIgnored },
    "pre-8742afc": { AccessHasSeat: findings.revokeIgnored },
  }),
  seatCase("revoke-during-grant", {
    current: { AccessHasSeat: findings.revokeDuringGrant },
    "pre-8742afc": {
      AccessHasSeat: findings.revokeDuringGrant,
      SeatHasAccess: replays.i115,
    },
  }),
  seatCase("grant-response-lost", {
    current: { AccessHasSeat: findings.lostGrantResponse },
    "pre-8742afc": {},
  }),
  fulfillmentCase("retry-after-error", {
    current: {},
    "pre-8742afc": {
      NoExtraSeats: replays.i109,
      MarkerMeansMinted: replays.i76,
      OneEmailPerLine: replays.i109email,
    },
  }),
  fulfillmentCase("crash-mid-delivery", {
    current: {},
    "pre-8742afc": {
      NoExtraSeats: replays.i109,
      MarkerMeansMinted: replays.i76,
      OneEmailPerLine: replays.i109email,
    },
  }),
  fulfillmentCase("overlapping-redelivery", {
    current: {},
    "pre-8742afc": {
      NoExtraSeats: replays.i109,
      MarkerMeansMinted: replays.i76,
      OneEmailPerLine: replays.i109email,
    },
  }),
  fulfillmentCase("lease-takeover", {
    current: {},
    "pre-8742afc": {
      NoExtraSeats: replays.i109,
      MarkerMeansMinted: replays.i76,
      OneEmailPerLine: replays.i109email,
    },
  }),
  fulfillmentCase("slow-delivery-takeover", {
    current: {},
    "pre-8742afc": {
      NoExtraSeats: replays.i109,
      MarkerMeansMinted: replays.i76,
      OneEmailPerLine: replays.i109email,
    },
  }),
  fulfillmentCase("order-learners-retry", {
    current: {},
    "pre-8742afc": { NoExtraSeats: replays.i109 },
  }),
  fulfillmentCase("order-learners-crash", {
    current: {},
    "pre-8742afc": {
      NoExtraSeats: replays.i109,
      OneEmailPerLine: replays.i109email,
    },
  }),
  fulfillmentCase("order-learners-overlapping", {
    current: {},
    "pre-8742afc": {
      NoExtraSeats: replays.i109,
      OneEmailPerLine: replays.i109email,
    },
  }),
  fulfillmentCase("same-course-lines", {
    current: {
      PaidSeatsMinted: findings.sameCourseLines,
      MarkerMeansMinted: findings.sameCourseLines,
    },
    "pre-8742afc": { MarkerMeansMinted: replays.i76 },
  }),
];

const { values } = parseArgs({
  options: {
    variant: { type: "string" },
    scenario: { type: "string" },
    trace: { type: "boolean", default: false },
  },
});

const allVariants: Variant[] = ["current", "pre-8742afc"];
const variants = allVariants.filter(
  (variant) => values.variant === undefined || values.variant === variant,
);
const scenarioNames = new Set(cases.map((testCase) => testCase.scenario.name));
const unwired = [...seatScenarios, ...fulfillmentScenarios]
  .map((scenario) => scenario.name)
  .filter((name) => !scenarioNames.has(name));

if (variants.length === 0) {
  console.error(
    `Unknown --variant ${values.variant}. Use ${allVariants.join(" or ")}.`,
  );
  process.exit(1);
}
if (values.scenario !== undefined && !scenarioNames.has(values.scenario)) {
  console.error(
    `Unknown --scenario ${values.scenario}. Use one of: ${[...scenarioNames].join(", ")}.`,
  );
  process.exit(1);
}
if (unwired.length > 0) {
  console.error(
    `Scenarios missing from cases in tests/models/verify.ts: ${unwired.join(", ")}.`,
  );
  process.exit(1);
}

const printTrace = (violation: Violation) => {
  console.log(`      ${violation.meaning}`);
  violation.trace.forEach((step, index) => {
    console.log(`      ${String(index + 1).padStart(2)}. ${step}`);
  });
  console.log(`      end: ${violation.finalState}`);
};

const started = performance.now();
let mismatches = 0;

for (const variant of variants) {
  console.log(`\n=== ${variant} ===`);
  for (const testCase of cases) {
    const { scenario } = testCase;
    if (values.scenario && values.scenario !== scenario.name) continue;
    const result = testCase.run(variant);
    const expected = testCase.expected[variant];
    console.log(
      `\n${testCase.model} / ${scenario.name} (${result.states} states): ${scenario.story}`,
    );

    const properties = new Set([
      ...Object.keys(expected),
      ...result.violations.keys(),
    ]);
    for (const property of properties) {
      const violation = result.violations.get(property);
      const reason = expected[property];
      const matches = Boolean(violation) === Boolean(reason);
      if (!matches) mismatches++;
      const verdict = violation ? "VIOLATED" : "holds";
      const note = reason ?? "expected to hold";
      console.log(
        `  ${matches ? "ok  " : "FAIL"} ${property}: ${verdict} (${note})`,
      );
      if (violation && (values.trace || !matches)) printTrace(violation);
      if (!violation && reason) {
        console.log(
          "      The expected violation no longer reproduces. If the code was fixed, drop this expectation; otherwise the model drifted.",
        );
      }
    }
    if (properties.size === 0) console.log("  ok   all properties hold");
  }
}

const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  `\n${mismatches === 0 ? "PASS" : `FAIL: ${mismatches} unexpected verdicts`} in ${seconds}s`,
);
process.exit(mismatches === 0 ? 0 : 1);
