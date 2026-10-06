/**
 * Seat assignment helpers.
 *
 * The grace-period rule is time-based, and the run spans three processes (test
 * runner, app server, database) that all read the real clock, so mocking time
 * is not an option. Writing an assignment timestamp from the past is, and it is
 * fully deterministic.
 */

import type { Seat } from "@prisma/client";
import { prisma } from "./db";

/** A `Date` exactly `days` days before now. Use with `backdateSeatAssignment`. */
export const daysAgo = (days: number): Date =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000);

/** A `Date` exactly `hours` hours before now, for grace-period boundaries. */
export const hoursAgo = (hours: number): Date =>
  new Date(Date.now() - hours * 60 * 60 * 1000);

/**
 * The seats one organization holds for one course, in creation order. Scoped to
 * both, so another spec's rows in the shared database cannot leak into a count.
 */
export const seatsFor = (
  organizationId: string,
  courseId: string,
): Promise<Seat[]> =>
  prisma.seat.findMany({ where: { organizationId, courseId } });

/**
 * Sets a seat's `assignedAt` to an arbitrary point in time, so a spec can put
 * the seat inside or outside the grace period without waiting or mocking.
 *
 * ```ts
 * await backdateSeatAssignment(seat.id, daysAgo(31));
 * ```
 *
 * Only the timestamp is touched; `learnerId` is left as it is, so assign the
 * learner first (through the app, or with a direct `prisma.seat.update`) and
 * backdate afterwards.
 */
export const backdateSeatAssignment = (
  seatId: string,
  assignedAt: Date,
): Promise<Seat> =>
  prisma.seat.update({ where: { id: seatId }, data: { assignedAt } });

/**
 * Assigns a seat to a learner directly in the database, skipping the Kajabi
 * grant the app would make. For specs and scenarios that need occupied seats
 * as a starting state, not for testing assignment itself.
 */
export const assignSeat = (
  seatId: string,
  learnerId: string,
  assignedAt: Date = new Date(),
): Promise<Seat> =>
  prisma.seat.update({
    where: { id: seatId },
    data: { learnerId, assignedAt },
  });
