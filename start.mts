// What the container runs (Dockerfile). The database gets every index the
// schema declares before the server listens: when one can't be created this
// throws, the new revision never becomes ready and the deploy fails, while
// the previous revision keeps the traffic.

import { PrismaClient } from "@prisma/client";
import { ensureIndexes } from "./prisma/indexes.mts";

const db = new PrismaClient();

try {
  const created = await ensureIndexes((command) => db.$runCommandRaw(command));
  if (created.length > 0) console.log(`Created indexes: ${created.join(", ")}`);
} finally {
  await db.$disconnect();
}

// The standalone server `next build` writes next to this file in the image.
await import(new URL("./server.js", import.meta.url).href);
