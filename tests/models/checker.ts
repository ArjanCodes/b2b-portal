export type Transition<S> = { step: string; next: S };

export type Property<S> = {
  name: string;
  meaning: string;
  scope: "always" | "end";
  holds: (state: S) => boolean;
};

export type Model<S> = {
  init: S;
  next: (state: S) => Transition<S>[];
  properties: Property<S>[];
  describe: (state: S) => string;
};

export type Violation = {
  property: string;
  meaning: string;
  trace: string[];
  finalState: string;
};

export type CheckResult = {
  states: number;
  violations: Map<string, Violation>;
};

type Visit<S> = { state: S; parent: string | null; step: string | null };

const traceTo = <S>(visited: Map<string, Visit<S>>, key: string) => {
  const steps: string[] = [];
  let cursor: string | null = key;
  while (cursor !== null) {
    const visit: Visit<S> | undefined = visited.get(cursor);
    if (!visit) break;
    if (visit.step !== null) steps.unshift(visit.step);
    cursor = visit.parent;
  }
  return steps;
};

export const check = <S>(model: Model<S>, maxStates = 1_000_000) => {
  const visited = new Map<string, Visit<S>>();
  const violations = new Map<string, Violation>();
  const initKey = JSON.stringify(model.init);
  visited.set(initKey, { state: model.init, parent: null, step: null });
  const queue = [initKey];

  const record = (property: Property<S>, key: string, state: S) => {
    if (violations.has(property.name) || property.holds(state)) return;
    violations.set(property.name, {
      property: property.name,
      meaning: property.meaning,
      trace: traceTo(visited, key),
      finalState: model.describe(state),
    });
  };

  for (let head = 0; head < queue.length; head++) {
    const key = queue[head];
    const visit = visited.get(key);
    if (!visit) continue;
    const transitions = model.next(visit.state);

    for (const property of model.properties) {
      if (property.scope === "always" || transitions.length === 0) {
        record(property, key, visit.state);
      }
    }

    for (const { step, next } of transitions) {
      const nextKey = JSON.stringify(next);
      if (visited.has(nextKey)) continue;
      if (visited.size >= maxStates) {
        throw new Error(`State space exceeds ${maxStates} states`);
      }
      visited.set(nextKey, { state: next, parent: key, step });
      queue.push(nextKey);
    }
  }

  return { states: visited.size, violations } satisfies CheckResult;
};

export const update = <S>(state: S, change: (draft: S) => void): S => {
  const draft = structuredClone(state);
  change(draft);
  return draft;
};
