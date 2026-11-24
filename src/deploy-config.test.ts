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
