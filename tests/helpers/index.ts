/**
 * Test data helpers, shared by the `browser` and `api` projects.
 *
 * ```ts
 * import { seedOrganization, seedCourse } from "../helpers";
 * ```
 *
 * Everything writes straight to the sandbox database through one Prisma client
 * (`./db`), never through the app's `@/lib/db`. Identifiers that must be unique
 * are generated per call, because the database is a fresh instance per run but
 * is shared by every spec in that run and nothing truncates it in between.
 *
 * What belongs here: everything a spec imports. The barrel is the specs' import
 * surface, so an export with no spec behind it is dead weight and is removed
 * rather than kept "for later". Helpers still import each other by module path,
 * so an internal-only export simply stays out of this file.
 *
 * What does not belong here: `./fixtures`. `test` and `expect` come from
 * `../helpers/fixtures` directly, because re-exporting the Playwright test
 * object through the same barrel the fixtures themselves reach into would make
 * the module import itself back.
 */

export { type AssignmentOutcome, isAssigned, isFailed } from "./assignments";
export {
  mintStripeCustomerId,
  STORED_TEST_BILLING_ADDRESS,
  TEST_BILLING_ADDRESS,
  TEST_STRIPE_ADDRESS,
  TEST_VAT_ID,
} from "./billing";
export { type SeedPrice, seedCourse, seedStripeCourse } from "./courses";
export {
  assignSeatViaUi,
  inviteThroughModal,
  signIn,
  unassignSeatViaUi,
} from "./dashboard";
export { disconnectTestDb, prisma } from "./db";
export { seedGrantableCourse } from "./grants";
export {
  courseIdOf,
  type SeededFulfillableInvoice,
  seedFulfillableInvoice,
} from "./invoices";
export { seedLearner, uniqueEmail } from "./learners";
export {
  DEFAULT_ADMIN_PASSWORD,
  type SeededOrganization,
  seedOrganization,
  seedPendingOrganization,
} from "./organizations";
export { findUnnamedControls, measureVisualRules } from "./page-checks";
export {
  holdQuotePdf,
  type QuoteScenario,
  seedQuoteScenario,
  UNIT_AMOUNT,
} from "./quotes";
export { expectNoSidewaysScroll, findSidewaysOverflow } from "./scroll";
export {
  assignSeat,
  backdateSeatAssignment,
  daysAgo,
  hoursAgo,
  seatsFor,
} from "./seats";
export { readEmailVerificationCode, readInvitationCode } from "./secrets";
export { callServerAction, findServerActionId } from "./server-actions";
export {
  fillSignupForm,
  SIGNUP_COUNTRY,
  type SignupDetails,
  selectCountry,
} from "./signup-form";
export { seedSysAdmin } from "./sysadmin";
export {
  deliverStripeWebhook,
  type StripeEventPayload,
  stripeCustomerUpdatedEvent,
  stripeInvoiceEvent,
} from "./webhooks";
