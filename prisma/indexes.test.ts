import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "../tests/helpers/unit";
import { ensureIndexes, indexes, missingIndexes } from "./indexes.mts";

const run = (command: Parameters<typeof db.$runCommandRaw>[0]) =>
  db.$runCommandRaw(command);

const fieldsOf = (list: string): Record<string, 1 | -1> =>
  Object.fromEntries(
    list
      .split(",")
      .map((field) => field.trim())
      .map((field) => [field.split("(")[0], field.includes("Desc") ? -1 : 1]),
  );

/** The indexes schema.prisma declares, in the shape of the list. */
const schemaIndexes = () => {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const declared: typeof indexes = {};
  let attributes = 0;

  for (const [, body] of schema.matchAll(/^model \w+ \{$(.*?)^\}$/gms)) {
    const collection = body.match(/@@map\("(\w+)"\)/)?.[1] ?? "";
    attributes += body.match(/@unique|@@unique|@@index/g)?.length ?? 0;

    declared[collection] = [
      ...[...body.matchAll(/^\s+(\w+)\s.*@unique/gm)].map(([, field]) => ({
        key: { [field]: 1 as const },
        unique: true as const,
      })),
      ...[...body.matchAll(/@@unique\(\[(.+)\]\)/g)].map(([, fields]) => ({
        key: fieldsOf(fields),
        unique: true as const,
      })),
      ...[...body.matchAll(/@@index\(\[(.+)\]\)/g)].map(([, fields]) => ({
        key: fieldsOf(fields),
      })),
    ];
  }

  return { declared, attributes };
};

const sorted = (list: typeof indexes) =>
  Object.entries(list)
    .flatMap(([collection, specs]) =>
      specs.map((spec) => `${collection} ${JSON.stringify(spec)}`),
    )
    .sort();

// The helper has created the indexes once; a test may leave one missing.
beforeEach(async () => {
  await ensureIndexes(run);
});

describe("the index list", () => {
  it("has every index schema.prisma declares, and no other", () => {
    const { declared, attributes } = schemaIndexes();

    expect(sorted(indexes)).toEqual(sorted(declared));
    // An attribute written in a way this test can't read must not pass unseen.
    expect(sorted(declared)).toHaveLength(attributes);
  });
});

describe("ensureIndexes", () => {
  it("creates only what the database lacks", async () => {
    await run({ dropIndexes: "learners", index: "*" });
    await run({ drop: "events" });

    expect(await ensureIndexes(run)).toEqual([
      "learners_email_organizationId_key",
      "learners_organizationId_idx",
      "events_organizationId_dedupeKey_key",
      "events_createdAt_idx",
    ]);
    expect(await missingIndexes(run)).toEqual([]);
    expect(await ensureIndexes(run)).toEqual([]);
  });

  it("accepts an index on the same fields under another name", async () => {
    await run({ dropIndexes: "courses", index: "courses_slug_key" });
    await run({
      createIndexes: "courses",
      indexes: [{ key: { slug: 1 }, name: "by_hand", unique: true }],
    });

    expect(await ensureIndexes(run)).toEqual([]);

    await run({ dropIndexes: "courses", index: "by_hand" });
  });

  it("names each index it can't create, without the documents' values", async () => {
    await run({ dropIndexes: "courses", index: "courses_slug_key" });
    await run({
      insert: "courses",
      documents: [
        { slug: "secret-value", stripeProductId: "prod_1" },
        { slug: "secret-value", stripeProductId: "prod_2" },
      ],
    });
    // Not unique, where the schema asks for a unique index.
    await run({ dropIndexes: "users", index: "users_email_key" });
    await run({
      createIndexes: "users",
      indexes: [{ key: { email: 1 }, name: "users_email_key" }],
    });

    const error = await ensureIndexes(run).catch((caught: Error) => caught);

    expect(error).toBeInstanceOf(Error);
    const { message } = error as Error;
    expect(message).toContain(
      "users_email_key on users (another index on these fields or with this name is in the way)",
    );
    expect(message).toContain(
      "courses_slug_key on courses (existing documents have the same values)",
    );
    expect(message).not.toContain("secret-value");

    await run({ dropIndexes: "users", index: "users_email_key" });
    await run({ delete: "courses", deletes: [{ q: {}, limit: 0 }] });
  });
});
