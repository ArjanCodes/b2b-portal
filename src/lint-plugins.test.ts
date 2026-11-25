import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, it } from "vitest";

it("runs every Biome lint plugin without a runtime error, which Biome reports only as info and which silently disables the rule", () => {
  const root = join(import.meta.dirname, "..");
  const { stdout, stderr } = spawnSync(
    join(root, "node_modules/.bin/biome"),
    ["lint", "--diagnostic-level=info", "--max-diagnostics=none", "src"],
    { cwd: root, encoding: "utf8" },
  );
  const errored = `${stdout}${stderr}`
    .split("\n")
    .filter((line) => line.includes("errored:"));
  expect(errored).toEqual([]);
}, 60_000);
