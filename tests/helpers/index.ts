/**
 * Test data helpers, shared by the `browser` and `api` projects.
 *
 * ```ts
 * import { seedOrganization, seedCourse } from "../helpers";
 * ```
 *
 * Everything writes straight to the sandbox database through one Prisma client
 * (`./db`), never through the app's `@/lib/db`. Identifiers that must be unique
 * are generated per call, because the database is shared by every spec in a run
 * and `fullyParallel` is on.
 */

export { hashApiKey } from "./api-key";
export {
  type SeedCourseOptions,
  type SeededCourse,
  seedCourse,
} from "./courses";
export { disconnectTestDb, prisma } from "./db";
export { type SeedLearnerOptions, seedLearner } from "./learners";
export {
  type ApiHeaders,
  DEFAULT_ADMIN_PASSWORD,
  SESSION_COOKIE_NAME,
  type SeededOrganization,
  type SeedOrganizationOptions,
  type SessionCookie,
  seedOrganization,
  seedPendingOrganization,
} from "./organizations";
export { backdateSeatAssignment, daysAgo } from "./seats";
export {
  issuePasswordResetToken,
  readEmailVerificationCode,
  readInvitationCode,
  readPasswordResetTokenHash,
} from "./secrets";
export { seedSysAdmin } from "./sysadmin";
export {
  type DeliverStripeWebhookOptions,
  deliverStripeWebhook,
  STRIPE_WEBHOOK_PATH,
  STRIPE_WEBHOOK_SECRET,
  type StripeEventPayload,
  type StripeInvoiceEventLine,
  type StripeInvoiceEventOptions,
  signStripePayload,
  stripeCustomerUpdatedEvent,
  stripeEvent,
  stripeInvoiceEvent,
} from "./webhooks";
