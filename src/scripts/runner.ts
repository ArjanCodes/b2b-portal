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

  // List Kajabi courses/products:
  // const { listKajabiCourses } = await import("./list-courses");
  // await listKajabiCourses();

  process.exit(0);
})().catch((err) => {
  console.error(err);
  throw err;
});
