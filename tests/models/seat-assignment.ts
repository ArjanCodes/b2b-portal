import { type Model, type Transition, update } from "./checker";

export type Variant = "current" | "pre-8742afc";
type Learner = "A" | "B" | "C";
type SeatId = "s1" | "s2";
type Holder = Learner | null | "deleted";
type GrantOutcome = "ok" | "rejected" | "thrown" | "appliedButLost";
type RevokeOutcome = "ok" | "rejected";
type Report = { learner: Learner; status: "assigned" | "failed" };

type AdminAssign = {
  kind: "adminAssignSeatAction";
  seat: SeatId;
  learner: Learner;
  pc:
    | "getSeatById"
    | "claimSeatById"
    | "grantStripeOffer"
    | "updateSeatById(assign)"
    | "updateSeatById(release)"
    | "done";
  reports: Report[];
};

type BulkAssign = {
  kind: "assignSeatsToCourse";
  learners: Learner[];
  pending: Learner[];
  candidates: SeatId[];
  seat: SeatId | null;
  pc:
    | "getSeatsForCourse"
    | "claimSeatById"
    | "grantStripeOffer"
    | "updateSeatById(release)"
    | "done";
  reports: Report[];
};

type Branch = {
  learner: Learner;
  seat: SeatId;
  pc:
    | "claimSeatById"
    | "grantStripeOffer"
    | "updateSeatById(release)"
    | "resolved"
    | "skipped"
    | "rejected";
};

type LegacyBulkAssign = {
  kind: "assignSeatsToCourse(Promise.all)";
  learners: Learner[];
  branches: Branch[];
  pc: "getSeatsForCourse" | "Promise.all" | "done";
  reports: Report[];
};

type RevokeSeat = {
  kind: "revokeSeat";
  seat: SeatId;
  learner: Learner | null;
  pc: "getSeatById" | "revokeStripeOffer" | "updateSeatById(release)" | "done";
  reports: Report[];
};

type DeleteSeats = {
  kind: "deleteSeatsAction";
  seats: SeatId[];
  pc: "getSeatsByIds" | "deleteSeatsByIds" | "done";
  reports: Report[];
};

type Proc =
  | AdminAssign
  | BulkAssign
  | LegacyBulkAssign
  | RevokeSeat
  | DeleteSeats;

export type SeatState = {
  seats: Partial<Record<SeatId, Holder>>;
  writer: Partial<Record<SeatId, number | null>>;
  access: Learner[];
  procs: Proc[];
};

type Request =
  | { kind: "adminAssignSeatAction"; seat: SeatId; learner: Learner }
  | { kind: "assignSeatsToCourse"; learners: Learner[] }
  | { kind: "revokeSeat"; seat: SeatId }
  | { kind: "deleteSeatsAction"; seats: SeatId[] };

export type SeatScenario = {
  name: string;
  story: string;
  seats: Partial<Record<SeatId, Learner | null>>;
  access: Learner[];
  requests: Request[];
  grantOutcomes: GrantOutcome[];
  revokeOutcomes: RevokeOutcome[];
};

const grant = (access: Learner[], learner: Learner) =>
  access.includes(learner) ? access : [...access, learner].sort();

const holderOf = (state: SeatState, seat: SeatId): Holder => {
  const holder = state.seats[seat];
  return holder === undefined ? "deleted" : holder;
};

const seatIds = (state: SeatState) => Object.keys(state.seats) as SeatId[];

const failAll = (learners: Learner[]): Report[] =>
  learners.map((learner) => ({ learner, status: "failed" }));

const startProc = (request: Request, variant: Variant): Proc => {
  switch (request.kind) {
    case "adminAssignSeatAction":
      return { ...request, pc: "getSeatById", reports: [] };
    case "assignSeatsToCourse":
      return variant === "current"
        ? {
            kind: "assignSeatsToCourse",
            learners: request.learners,
            pending: [],
            candidates: [],
            seat: null,
            pc: "getSeatsForCourse",
            reports: [],
          }
        : {
            kind: "assignSeatsToCourse(Promise.all)",
            learners: request.learners,
            branches: [],
            pc: "getSeatsForCourse",
            reports: [],
          };
    case "revokeSeat":
      return { ...request, learner: null, pc: "getSeatById", reports: [] };
    case "deleteSeatsAction":
      return { ...request, pc: "getSeatsByIds", reports: [] };
  }
};

type Step = Transition<SeatState>;

const procStep = (
  state: SeatState,
  index: number,
  label: string,
  change: (draft: SeatState, proc: Proc) => void,
): Step => ({
  step: `#${index} ${label}`,
  next: update(state, (draft) => change(draft, draft.procs[index])),
});

const snapshotForBulk = (state: SeatState, learners: Learner[]) => {
  const free = seatIds(state).filter((seat) => holderOf(state, seat) === null);
  const holding = seatIds(state).map((seat) => holderOf(state, seat));
  const toAssign = learners.filter((learner) => !holding.includes(learner));
  const error =
    free.length === 0
      ? "no_available_seats"
      : toAssign.length === 0
        ? "all_already_assigned"
        : toAssign.length > free.length
          ? "not_enough_seats"
          : null;
  return { free, toAssign, error };
};

const adminSteps = (
  state: SeatState,
  index: number,
  proc: AdminAssign,
  scenario: SeatScenario,
  variant: Variant,
): Step[] => {
  const name = `adminAssignSeatAction(${proc.seat}, ${proc.learner})`;
  const holder = holderOf(state, proc.seat);
  const finish = (draft: SeatState, status: Report["status"]) => {
    const own = draft.procs[index];
    own.pc = "done";
    own.reports = [{ learner: proc.learner, status }];
  };

  switch (proc.pc) {
    case "getSeatById":
      if (holder !== null) {
        return [
          procStep(
            state,
            index,
            `${name}: getSeatById sees ${holder}, stops`,
            (d) => finish(d, "failed"),
          ),
        ];
      }
      return [
        procStep(state, index, `${name}: getSeatById sees it free`, (_, p) => {
          p.pc = variant === "current" ? "claimSeatById" : "grantStripeOffer";
        }),
      ];
    case "claimSeatById":
      if (holder !== null) {
        return [
          procStep(
            state,
            index,
            `${name}: claimSeatById lost (seat_taken)`,
            (d) => finish(d, "failed"),
          ),
        ];
      }
      return [
        procStep(state, index, `${name}: claimSeatById won`, (d, p) => {
          d.seats[proc.seat] = proc.learner;
          d.writer[proc.seat] = index;
          p.pc = "grantStripeOffer";
        }),
      ];
    case "grantStripeOffer":
      return scenario.grantOutcomes.map((outcome) =>
        procStep(
          state,
          index,
          `${name}: grantStripeOffer ${outcome}`,
          (d, p) => {
            if (outcome === "ok" || outcome === "appliedButLost") {
              d.access = grant(d.access, proc.learner);
            }
            if (variant === "current") {
              if (outcome === "ok") finish(d, "assigned");
              else p.pc = "updateSeatById(release)";
              return;
            }
            if (outcome === "thrown") finish(d, "failed");
            else p.pc = "updateSeatById(assign)";
          },
        ),
      );
    case "updateSeatById(assign)":
      return [
        procStep(
          state,
          index,
          `${name}: updateSeatById writes ${proc.learner}`,
          (d) => {
            if (holder === "deleted") {
              finish(d, "failed");
              return;
            }
            d.seats[proc.seat] = proc.learner;
            d.writer[proc.seat] = index;
            finish(d, "assigned");
          },
        ),
      ];
    case "updateSeatById(release)":
      return [
        procStep(
          state,
          index,
          `${name}: updateSeatById releases the seat`,
          (d) => {
            if (holder !== "deleted") {
              d.seats[proc.seat] = null;
              d.writer[proc.seat] = null;
            }
            finish(d, "failed");
          },
        ),
      ];
    case "done":
      return [];
  }
};

const bulkSteps = (
  state: SeatState,
  index: number,
  proc: BulkAssign,
  scenario: SeatScenario,
): Step[] => {
  const name = `assignSeatsToCourse([${proc.learners.join(", ")}])`;
  const learner = proc.pending[0];

  switch (proc.pc) {
    case "getSeatsForCourse": {
      const { free, toAssign, error } = snapshotForBulk(state, proc.learners);
      return [
        procStep(
          state,
          index,
          `${name}: getSeatsForCourse sees free [${free.join(", ")}]${error ? `, throws ${error}` : ""}`,
          (_, p) => {
            if (p.kind !== "assignSeatsToCourse") return;
            if (error) {
              p.pc = "done";
              p.reports = failAll(proc.learners);
              return;
            }
            p.pending = toAssign;
            p.candidates = free;
            p.pc = "claimSeatById";
          },
        ),
      ];
    }
    case "claimSeatById": {
      if (learner === undefined) {
        return [
          procStep(state, index, `${name}: returns outcomes`, (_, p) => {
            p.pc = "done";
          }),
        ];
      }
      const seat = proc.candidates[0];
      if (seat === undefined) {
        return [
          procStep(
            state,
            index,
            `${name}: no candidate left for ${learner}`,
            (_, p) => {
              if (p.kind !== "assignSeatsToCourse") return;
              p.reports.push({ learner, status: "failed" });
              p.pending.shift();
            },
          ),
        ];
      }
      const won = holderOf(state, seat) === null;
      return [
        procStep(
          state,
          index,
          `${name}: claimSeatById(${seat}, ${learner}) ${won ? "won" : "lost, tries next candidate"}`,
          (d, p) => {
            if (p.kind !== "assignSeatsToCourse") return;
            p.candidates.shift();
            if (!won) return;
            d.seats[seat] = learner;
            d.writer[seat] = index;
            p.seat = seat;
            p.pc = "grantStripeOffer";
          },
        ),
      ];
    }
    case "grantStripeOffer":
      if (learner === undefined) return [];
      return scenario.grantOutcomes.map((outcome) =>
        procStep(
          state,
          index,
          `${name}: grantStripeOffer(${learner}) ${outcome}`,
          (d, p) => {
            if (p.kind !== "assignSeatsToCourse") return;
            if (outcome === "ok" || outcome === "appliedButLost") {
              d.access = grant(d.access, learner);
            }
            if (outcome === "ok") {
              p.reports.push({ learner, status: "assigned" });
              p.pending.shift();
              p.seat = null;
              p.pc = "claimSeatById";
              return;
            }
            p.pc = "updateSeatById(release)";
          },
        ),
      );
    case "updateSeatById(release)": {
      const seat = proc.seat;
      if (learner === undefined || seat === null) return [];
      return [
        procStep(
          state,
          index,
          `${name}: updateSeatById releases ${seat}`,
          (d, p) => {
            if (p.kind !== "assignSeatsToCourse") return;
            if (holderOf(d, seat) === "deleted") {
              p.pc = "done";
              p.reports = failAll(proc.learners);
              return;
            }
            d.seats[seat] = null;
            d.writer[seat] = null;
            p.reports.push({ learner, status: "failed" });
            p.pending.shift();
            p.seat = null;
            p.pc = "claimSeatById";
          },
        ),
      ];
    }
    case "done":
      return [];
  }
};

const legacyBulkSteps = (
  state: SeatState,
  index: number,
  proc: LegacyBulkAssign,
  scenario: SeatScenario,
): Step[] => {
  const name = `assignSeatsToCourse([${proc.learners.join(", ")}])`;

  if (proc.pc === "getSeatsForCourse") {
    const { free, toAssign, error } = snapshotForBulk(state, proc.learners);
    return [
      procStep(
        state,
        index,
        `${name}: getSeatsForCourse sees free [${free.join(", ")}]${error ? `, throws ${error}` : ""}`,
        (_, p) => {
          if (p.kind !== "assignSeatsToCourse(Promise.all)") return;
          if (error) {
            p.pc = "done";
            p.reports = failAll(proc.learners);
            return;
          }
          p.branches = toAssign.map((learner, position) => ({
            learner,
            seat: free[position],
            pc: "claimSeatById",
          }));
          p.pc = "Promise.all";
        },
      ),
    ];
  }

  if (proc.pc === "done") return [];

  const steps: Step[] = [];
  proc.branches.forEach((branch, position) => {
    const label = `${name} branch ${branch.learner}`;
    const branchStep = (
      text: string,
      change: (d: SeatState, b: Branch) => void,
    ) =>
      procStep(state, index, `${label}: ${text}`, (d, p) => {
        if (p.kind !== "assignSeatsToCourse(Promise.all)") return;
        change(d, p.branches[position]);
      });

    switch (branch.pc) {
      case "claimSeatById": {
        const won = holderOf(state, branch.seat) === null;
        steps.push(
          branchStep(
            `claimSeatById(${branch.seat}) ${won ? "won" : "lost, skips learner"}`,
            (d, b) => {
              if (!won) {
                b.pc = "skipped";
                return;
              }
              d.seats[branch.seat] = branch.learner;
              d.writer[branch.seat] = index;
              b.pc = "grantStripeOffer";
            },
          ),
        );
        return;
      }
      case "grantStripeOffer":
        for (const outcome of scenario.grantOutcomes) {
          steps.push(
            branchStep(`grantStripeOffer ${outcome}`, (d, b) => {
              if (outcome === "ok" || outcome === "appliedButLost") {
                d.access = grant(d.access, branch.learner);
              }
              b.pc =
                outcome === "ok"
                  ? "resolved"
                  : outcome === "thrown"
                    ? "rejected"
                    : "updateSeatById(release)";
            }),
          );
        }
        return;
      case "updateSeatById(release)":
        steps.push(
          branchStep(
            `updateSeatById releases ${branch.seat}, throws`,
            (d, b) => {
              if (holderOf(d, branch.seat) !== "deleted") {
                d.seats[branch.seat] = null;
                d.writer[branch.seat] = null;
              }
              b.pc = "rejected";
            },
          ),
        );
        return;
      default:
        return;
    }
  });

  const settled = proc.branches.every((b) =>
    ["resolved", "skipped", "rejected"].includes(b.pc),
  );
  if (settled) {
    const rejected = proc.branches.some((b) => b.pc === "rejected");
    steps.push(
      procStep(
        state,
        index,
        `${name}: Promise.all ${rejected ? "rejects the whole batch" : "resolves"}`,
        (_, p) => {
          if (p.kind !== "assignSeatsToCourse(Promise.all)") return;
          p.pc = "done";
          p.reports = rejected
            ? failAll(proc.learners)
            : proc.branches.map((b) => ({
                learner: b.learner,
                status: b.pc === "resolved" ? "assigned" : "failed",
              }));
        },
      ),
    );
  }
  return steps;
};

const revokeSteps = (
  state: SeatState,
  index: number,
  proc: RevokeSeat,
  scenario: SeatScenario,
): Step[] => {
  const name = `revokeSeat(${proc.seat})`;
  const holder = holderOf(state, proc.seat);

  switch (proc.pc) {
    case "getSeatById":
      return [
        procStep(
          state,
          index,
          `${name}: getSeatById sees ${holder ?? "empty"}`,
          (_, p) => {
            if (p.kind !== "revokeSeat") return;
            if (holder === null || holder === "deleted") {
              p.pc = "done";
              return;
            }
            p.learner = holder;
            p.pc = "revokeStripeOffer";
          },
        ),
      ];
    case "revokeStripeOffer": {
      const learner = proc.learner;
      if (learner === null) return [];
      return scenario.revokeOutcomes.map((outcome) =>
        procStep(
          state,
          index,
          `${name}: revokeStripeOffer(${learner}) ${outcome}${outcome === "rejected" ? ", result ignored" : ""}`,
          (d, p) => {
            if (outcome === "ok") {
              d.access = d.access.filter((l) => l !== learner);
            }
            p.pc = "updateSeatById(release)";
          },
        ),
      );
    }
    case "updateSeatById(release)":
      return [
        procStep(
          state,
          index,
          `${name}: updateSeatById releases the seat`,
          (d, p) => {
            if (holder !== "deleted") {
              d.seats[proc.seat] = null;
              d.writer[proc.seat] = null;
            }
            p.pc = "done";
          },
        ),
      ];
    case "done":
      return [];
  }
};

const deleteSteps = (
  state: SeatState,
  index: number,
  proc: DeleteSeats,
): Step[] => {
  const name = `deleteSeatsAction([${proc.seats.join(", ")}])`;

  switch (proc.pc) {
    case "getSeatsByIds": {
      const holders = proc.seats.map((seat) => holderOf(state, seat));
      const allGone = holders.every((h) => h === "deleted");
      const anyAssigned = holders.some((h) => h !== null && h !== "deleted");
      const proceeds = !allGone && !anyAssigned;
      return [
        procStep(
          state,
          index,
          `${name}: getSeatsByIds sees [${holders.map((h) => h ?? "empty").join(", ")}]${proceeds ? ", all unassigned" : ", stops"}`,
          (_, p) => {
            p.pc = proceeds ? "deleteSeatsByIds" : "done";
          },
        ),
      ];
    }
    case "deleteSeatsByIds":
      return [
        procStep(
          state,
          index,
          `${name}: deleteSeatsByIds deletes by id only`,
          (d, p) => {
            for (const seat of proc.seats) {
              d.seats[seat] = "deleted";
              d.writer[seat] = null;
            }
            p.pc = "done";
          },
        ),
      ];
    case "done":
      return [];
  }
};

const procSteps = (
  state: SeatState,
  index: number,
  proc: Proc,
  scenario: SeatScenario,
  variant: Variant,
): Step[] => {
  switch (proc.kind) {
    case "adminAssignSeatAction":
      return adminSteps(state, index, proc, scenario, variant);
    case "assignSeatsToCourse":
      return bulkSteps(state, index, proc, scenario);
    case "assignSeatsToCourse(Promise.all)":
      return legacyBulkSteps(state, index, proc, scenario);
    case "revokeSeat":
      return revokeSteps(state, index, proc, scenario);
    case "deleteSeatsAction":
      return deleteSteps(state, index, proc);
  }
};

const holdersOf = (state: SeatState) =>
  seatIds(state).map((seat) => ({ seat, holder: holderOf(state, seat) }));

export const seatModel = (
  scenario: SeatScenario,
  variant: Variant,
): Model<SeatState> => ({
  init: {
    seats: { ...scenario.seats },
    writer: Object.fromEntries(
      Object.keys(scenario.seats).map((seat) => [seat, null]),
    ),
    access: [...scenario.access].sort(),
    procs: scenario.requests.map((request) => startProc(request, variant)),
  },
  next: (state) =>
    state.procs.flatMap((proc, index) =>
      procSteps(state, index, proc, scenario, variant),
    ),
  properties: [
    {
      name: "AccessHasSeat",
      meaning:
        "Every learner with Kajabi access holds a seat: nobody gets the course without a paid seat.",
      scope: "end",
      holds: (state) =>
        state.access.every((learner) =>
          holdersOf(state).some(({ holder }) => holder === learner),
        ),
    },
    {
      name: "SeatHasAccess",
      meaning:
        "Every seat holder has Kajabi access: no paid seat is stranded on a learner who never got the course.",
      scope: "end",
      holds: (state) =>
        holdersOf(state).every(
          ({ holder }) =>
            holder === null ||
            holder === "deleted" ||
            state.access.includes(holder),
        ),
    },
    {
      name: "OneSeatPerLearner",
      meaning: "No learner holds two seats in the same course.",
      scope: "end",
      holds: (state) => {
        const held = holdersOf(state)
          .map(({ holder }) => holder)
          .filter((h) => h !== null && h !== "deleted");
        return new Set(held).size === held.length;
      },
    },
    {
      name: "FailedLeavesNothing",
      meaning:
        "A learner a request reports as failed holds no seat that request claimed.",
      scope: "end",
      holds: (state) =>
        state.procs.every((proc, index) =>
          proc.reports
            .filter((report) => report.status === "failed")
            .every(
              (report) =>
                !holdersOf(state).some(
                  ({ seat, holder }) =>
                    holder === report.learner && state.writer[seat] === index,
                ),
            ),
        ),
    },
  ],
  describe: (state) =>
    `seats ${holdersOf(state)
      .map(({ seat, holder }) => `${seat}=${holder ?? "empty"}`)
      .join(
        ", ",
      )}; Kajabi access [${state.access.join(", ")}]; reports ${state.procs
      .map(
        (proc, index) =>
          `#${index} ${proc.reports.map((r) => `${r.learner}:${r.status}`).join(" ") || "-"}`,
      )
      .join("; ")}`,
});

const allGrantFailures: GrantOutcome[] = ["ok", "rejected", "thrown"];

export const seatScenarios: SeatScenario[] = [
  {
    name: "admin-vs-admin",
    story:
      "Two sysadmins assign the same empty seat to different learners at once (issue #114).",
    seats: { s1: null },
    access: [],
    requests: [
      { kind: "adminAssignSeatAction", seat: "s1", learner: "A" },
      { kind: "adminAssignSeatAction", seat: "s1", learner: "B" },
    ],
    grantOutcomes: ["ok"],
    revokeOutcomes: ["ok"],
  },
  {
    name: "admin-vs-bulk",
    story:
      "A sysadmin assigns s1 while a customer bulk-assigns two learners; any Kajabi grant may fail or throw.",
    seats: { s1: null, s2: null },
    access: [],
    requests: [
      { kind: "adminAssignSeatAction", seat: "s1", learner: "A" },
      { kind: "assignSeatsToCourse", learners: ["B", "C"] },
    ],
    grantOutcomes: allGrantFailures,
    revokeOutcomes: ["ok"],
  },
  {
    name: "bulk-grant-failure",
    story:
      "A bulk assignment of two learners where a Kajabi grant fails or throws (issue #115).",
    seats: { s1: null, s2: null },
    access: [],
    requests: [{ kind: "assignSeatsToCourse", learners: ["A", "B"] }],
    grantOutcomes: allGrantFailures,
    revokeOutcomes: ["ok"],
  },
  {
    name: "double-submit-bulk",
    story:
      "The same learner is bulk-assigned twice at once, as from a double-submitted upload.",
    seats: { s1: null, s2: null },
    access: [],
    requests: [
      { kind: "assignSeatsToCourse", learners: ["A"] },
      { kind: "assignSeatsToCourse", learners: ["A"] },
    ],
    grantOutcomes: ["ok"],
    revokeOutcomes: ["ok"],
  },
  {
    name: "delete-vs-assign",
    story: "A sysadmin deletes an empty seat while a sysadmin assigns it.",
    seats: { s1: null },
    access: [],
    requests: [
      { kind: "deleteSeatsAction", seats: ["s1"] },
      { kind: "adminAssignSeatAction", seat: "s1", learner: "A" },
    ],
    grantOutcomes: ["ok"],
    revokeOutcomes: ["ok"],
  },
  {
    name: "revoke-failure",
    story: "A sysadmin revokes an assigned seat and the Kajabi revoke fails.",
    seats: { s1: "A" },
    access: ["A"],
    requests: [{ kind: "revokeSeat", seat: "s1" }],
    grantOutcomes: ["ok"],
    revokeOutcomes: ["ok", "rejected"],
  },
  {
    name: "revoke-during-grant",
    story:
      "A seat is revoked while its Kajabi grant is in flight, then reassigned.",
    seats: { s1: null },
    access: [],
    requests: [
      { kind: "adminAssignSeatAction", seat: "s1", learner: "A" },
      { kind: "revokeSeat", seat: "s1" },
      { kind: "assignSeatsToCourse", learners: ["B"] },
    ],
    grantOutcomes: ["ok", "rejected"],
    revokeOutcomes: ["ok"],
  },
  {
    name: "grant-response-lost",
    story:
      "Kajabi applies a grant but the response is lost, so grantOffer reports failure.",
    seats: { s1: null },
    access: [],
    requests: [{ kind: "adminAssignSeatAction", seat: "s1", learner: "A" }],
    grantOutcomes: ["ok", "appliedButLost"],
    revokeOutcomes: ["ok"],
  },
];
