import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { conflictingKeys } from "./env";

// The env file loads before the dynamic imports because some modules capture env vars at import time.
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
  // Step 1 — create the archived DB courses (placeholder stripeProductId):
  // const { addCourses } = await import("./add-courses");
  // await addCourses(false);

  // // Step 2 — create the Stripe products and link them to the courses:
  // const { syncCoursesToStripe } = await import("./sync-courses-stripe");
  // await syncCoursesToStripe(false);

  // Replace course prices with the active Stripe prices (pass false to apply):
  // const { syncPricesFromStripe } = await import("./sync-prices-from-stripe");
  // await syncPricesFromStripe(true);

  // List Kajabi courses/products:
  // const { listKajabiCourses } = await import("./list-courses");
  // await listKajabiCourses();

  // Lowercase all stored emails (pass false to apply):
  // const { lowercaseEmails } = await import("./lowercase-emails");
  // await lowercaseEmails(true);

  // Map the legacy organization active flag to a status (pass false to apply):
  // const { migrateOrganizationStatus } = await import(
  //   "./migrate-organization-status"
  // );
  // await migrateOrganizationStatus(true);

  // Backdate a seat's expiry to demo the expired state:
  // const { backdateSeatExpiry } = await import("./backdate-seat-expiry");
  // await backdateSeatExpiry("<seatId>");

  process.exit(0);
})().catch((err) => {
  console.error(err);
  throw err;
});
