import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

it("covers every nullable DateTime field in the Prisma schema", () => {
  const nullableDateFields = [
    ...read("../prisma/schema.prisma").matchAll(/^\s+(\w+)\s+DateTime\?/gm),
  ].map(([, field]) => field);
  const ruleFields = [
    ...read("./prisma-nullable-date-range.grit").matchAll(/`(\w+)`,?$/gm),
  ].map(([, field]) => field);

  expect(nullableDateFields.length).toBeGreaterThan(0);
  expect(ruleFields).toEqual(expect.arrayContaining(nullableDateFields));
});
