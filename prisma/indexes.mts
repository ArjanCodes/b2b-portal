// The container runs this file with plain Node before the server starts
// (start.mts), so it imports nothing and uses only erasable TypeScript.

type IndexSpec = { key: Record<string, 1 | -1>; unique?: true };
type IndexList = Record<string, IndexSpec[]>;

/**
 * Every index schema.prisma declares, by collection. An index added there
 * goes here too: indexes.test.ts fails when the two differ.
 */
export const indexes: IndexList = {
  users: [{ key: { email: 1 }, unique: true }, { key: { organizationId: 1 } }],
  sessions: [{ key: { userId: 1 } }],
  two_factor_attempts: [{ key: { userId: 1, attemptedAt: 1 } }],
  email_verification_codes: [{ key: { userId: 1 } }],
  password_reset_tokens: [{ key: { tokenHash: 1 }, unique: true }],
  invitations: [
    { key: { code: 1 }, unique: true },
    { key: { email: 1, organizationId: 1 } },
  ],
  organizations: [
    { key: { appId: 1 }, unique: true },
    { key: { stripeCustomerId: 1 } },
  ],
  courses: [
    { key: { slug: 1 }, unique: true },
    { key: { stripeProductId: 1 }, unique: true },
  ],
  learners: [
    { key: { email: 1, organizationId: 1 }, unique: true },
    { key: { organizationId: 1 } },
  ],
  seats: [
    { key: { organizationId: 1, courseId: 1 } },
    { key: { learnerId: 1 } },
    { key: { stripeInvoiceId: 1 } },
  ],
  invoice_fulfillments: [
    { key: { organizationId: 1, stripeInvoiceId: 1 }, unique: true },
  ],
  invoice_line_fulfillments: [
    {
      key: { organizationId: 1, stripeInvoiceId: 1, lineKey: 1 },
      unique: true,
    },
  ],
  invoice_seat_assignments: [
    { key: { organizationId: 1, stripeInvoiceId: 1 }, unique: true },
  ],
  order_idempotency_keys: [
    { key: { organizationId: 1, key: 1 }, unique: true },
  ],
  events: [
    { key: { organizationId: 1, dedupeKey: 1 }, unique: true },
    { key: { createdAt: -1 } },
  ],
};

type Json = string | number | boolean | Json[] | { [key: string]: Json };

/** Runs a MongoDB database command, such as Prisma's `$runCommandRaw`. */
type RunCommand = (command: { [key: string]: Json }) => Promise<unknown>;

type MissingIndex = { collection: string; name: string; spec: IndexSpec };

type Batch<T> = { cursor: { firstBatch: T[] } };
type StoredIndex = { key: Record<string, unknown>; unique?: boolean };

/** The name `prisma db push` gives the index. */
const indexName = (collection: string, { key, unique }: IndexSpec) =>
  `${collection}_${Object.keys(key).join("_")}_${unique ? "key" : "idx"}`;

// An index on the same fields with the same uniqueness gives the same
// guarantee, whatever its name.
const matches = (stored: StoredIndex, spec: IndexSpec) =>
  JSON.stringify(stored.key) === JSON.stringify(spec.key) &&
  Boolean(stored.unique) === Boolean(spec.unique);

export async function missingIndexes(
  run: RunCommand,
  wanted: IndexList = indexes,
): Promise<MissingIndex[]> {
  const collections = (await run({
    listCollections: 1,
    nameOnly: true,
  })) as Batch<{ name: string }>;
  const existing = new Set(collections.cursor.firstBatch.map((c) => c.name));
  const missing: MissingIndex[] = [];

  for (const [collection, specs] of Object.entries(wanted)) {
    const stored = existing.has(collection)
      ? ((await run({ listIndexes: collection })) as Batch<StoredIndex>).cursor
          .firstBatch
      : [];

    for (const spec of specs) {
      if (stored.some((index) => matches(index, spec))) continue;
      missing.push({ collection, name: indexName(collection, spec), spec });
    }
  }

  return missing;
}

// MongoDB's message quotes the values of the documents in the way, which can
// be personal data, so only its error name is passed on.
const failureReason = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  const name = message.match(/Error code \d+ \((\w+)\)/)?.[1];

  if (name === undefined) throw error;
  if (name === "DuplicateKey") return "existing documents have the same values";
  if (name === "IndexOptionsConflict" || name === "IndexKeySpecsConflict")
    return "another index on these fields or with this name is in the way";
  return name;
};

/**
 * Creates the indexes (and collections) the database lacks and returns their
 * names. Throws, naming each index, when one can't be created.
 */
export async function ensureIndexes(
  run: RunCommand,
  wanted: IndexList = indexes,
): Promise<string[]> {
  const missing = Object.groupBy(
    await missingIndexes(run, wanted),
    ({ collection }) => collection,
  );
  const created: string[] = [];
  const failed: string[] = [];

  for (const [collection, list = []] of Object.entries(missing)) {
    const create = (some: MissingIndex[]) =>
      run({
        createIndexes: collection,
        indexes: some.map(({ name, spec }) => ({ ...spec, name })),
      });

    try {
      await create(list);
      created.push(...list.map(({ name }) => name));
    } catch {
      // One at a time, to find out which index is the problem.
      for (const index of list) {
        try {
          await create([index]);
          created.push(index.name);
        } catch (error) {
          failed.push(
            `${index.name} on ${collection} (${failureReason(error)})`,
          );
        }
      }
    }
  }

  if (failed.length > 0) {
    throw new Error(`Could not create the index ${failed.join(", ")}`);
  }

  return created;
}
