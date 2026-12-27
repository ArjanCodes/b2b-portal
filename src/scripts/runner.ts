import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { conflictingKeys } from "./env";

// Load env before dynamic imports because modules like stripe.ts read process.env at import time.
const flagIndex = process.argv.indexOf("--env");
const envPath = flagIndex === -1 ? undefined : process.argv[flagIndex + 1];

if (!envPath || !existsSync(envPath)) {
  console.error("Usage: pnpm dev:scripts --env <path to env file>");
  process.exit(1);
}

const parsed = parse(readFileSync(envPath));
const conflicts = conflictingKeys(parsed, process.env);

if (conflicts.length > 0) {
  console.error(
    `Shell variables differ from ${envPath}: ${conflicts.join(", ")}. Unset them and run again.`,
  );
  process.exit(1);
}

Object.assign(process.env, parsed);
console.log(
  `Running scripts with ${envPath} (APP_ENV=${process.env.APP_ENV || "unset"})`,
);

(async () => {
  // Uncomment one script below to run it with `pnpm dev:scripts --env <file>`:
  // const { addCourses } = await import("./add-courses"); await addCourses(false);
  // const { syncCoursesToStripe } = await import("./sync-courses-stripe"); await syncCoursesToStripe(false);
  // const { syncPricesFromStripe } = await import("./sync-prices-from-stripe"); await syncPricesFromStripe(true);
  // const { listKajabiCourses } = await import("./list-courses"); await listKajabiCourses();
  // const { lowercaseEmails } = await import("./lowercase-emails"); await lowercaseEmails(true);
  // const { migrateOrganizationStatus } = await import("./migrate-organization-status"); await migrateOrganizationStatus(true);
  // const { recordStripeTax } = await import("./record-stripe-tax"); await recordStripeTax();
  // const { ensureDatabaseIndexes } = await import("./ensure-indexes"); await ensureDatabaseIndexes(true);
  // const { endLegacySessions } = await import("./end-legacy-sessions"); await endLegacySessions(true);
  // const { backdateSeatExpiry } = await import("./backdate-seat-expiry"); await backdateSeatExpiry("<seatId>");

  process.exit(0);
})().catch((err) => {
  console.error(err);
  throw err;
});
