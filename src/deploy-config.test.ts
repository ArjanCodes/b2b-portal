import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const root = join(import.meta.dirname, "..");
const workflowsDir = join(root, ".github/workflows");

const files = [
  ".env.example",
  ...readdirSync(workflowsDir).map((name) => join(".github/workflows", name)),
];

test.each(
  files,
)("%s has no NEXT_PUBLIC_ variables, because Docker images build without runtime secrets", (file) => {
  expect(readFileSync(join(root, file), "utf8")).not.toContain("NEXT_PUBLIC_");
});

const workflows = readdirSync(workflowsDir).map((name) =>
  join(".github/workflows", name),
);

test.each(
  workflows,
)("%s does not set PORT, which Cloud Run reserves and rejects on deploy", (file) => {
  expect(readFileSync(join(root, file), "utf8")).not.toMatch(/^\s*PORT=/m);
});
