import { loadEnvConfig } from "@next/env";

// Load .env BEFORE importing modules that read env vars at import time
// (e.g. the Kajabi client captures its credentials into module-level consts).
loadEnvConfig(process.cwd());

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
