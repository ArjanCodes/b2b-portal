import { afterAll, beforeEach } from "vitest";
import db from "@/lib/db";

export { fake } from "./unit-fake";
export { db };

type CollectionList = { cursor: { firstBatch: { name: string }[] } };

export async function resetDatabase() {
  const { cursor } = (await db.$runCommandRaw({
    listCollections: 1,
    nameOnly: true,
  })) as unknown as CollectionList;

  await Promise.all(
    cursor.firstBatch.map(({ name }) =>
      db.$runCommandRaw({ delete: name, deletes: [{ q: {}, limit: 0 }] }),
    ),
  );
}

beforeEach(resetDatabase);

afterAll(async () => {
  try {
    await db.$runCommandRaw({ dropDatabase: 1 });
  } finally {
    await db.$disconnect();
  }
});
