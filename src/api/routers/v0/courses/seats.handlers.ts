import { factory } from "@/api/factory";
import { getCourseById } from "@/lib/crud/courses";
import { getLearnerById } from "@/lib/crud/learners";
import { searchSeats } from "@/lib/crud/seats";
import db from "@/lib/db";
import { logger } from "@/lib/logger";
import { zValidator as validator } from "@hono/zod-validator";
import { z } from "zod";
import { assignSeats, getOrCreateLearners } from "./seats.utils";

export const listHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  async (c) => {
    const { id: courseId } = c.req.valid("param");

    const course = await getCourseById(courseId);

    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const dbSeats = await db.seat.findMany({
      where: {
        organizationId: c.get("organization").id,
        courseId: courseId,
      },
      select: { id: true, learnerId: true, assignedAt: true },
    });

    const seats = await Promise.all(
      dbSeats.map(async (seat) => {
        if (!seat.learnerId) {
          return {
            id: seat.id,
            learner: null,
            assignedAt: seat.assignedAt,
          };
        }

        const learner = await getLearnerById(seat.learnerId);

        return {
          id: seat.id,
          learner: {
            id: learner?.id,
            name: learner?.name,
            email: learner?.email,
          },
          assignedAt: seat.assignedAt,
        };
      }),
    );

    return c.json({
      seats,
    });
  },
);

export const createHandler = factory.createHandlers(
  validator(
    "param",
    z.object({
      id: z.string().regex(/^[0-9a-f]{24}$/),
    }),
  ),
  validator(
    "json",
    z
      .union([
        z.object({
          name: z.string(),
          email: z
            .string()
            .email({ message: "Please provide a valid email address" }),
        }),
        z.array(
          z.object({
            name: z.string(),
            email: z
              .string()
              .email({ message: "Please provide a valid email address" }),
          }),
        ),
      ])
      .superRefine((data, ctx) => {
        if (Array.isArray(data)) {
          if (data.length === 0) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "At least one seat must be assigned",
            });
          }
          const emails = new Set<string>();
          for (const seat of data) {
            if (emails.has(seat.email)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message:
                  "Duplicate email addresses found, please remove them before continuing",
              });
            }

            emails.add(seat.email);
          }
        }
      }),
  ),
  async (c) => {
    const { id: courseId } = c.req.valid("param");

    const course = await getCourseById(courseId);
    if (!course) {
      return c.json(
        {
          message: `Course with id ${courseId} not found`,
        },
        404,
      );
    }

    const validated = c.req.valid("json");

    const input = Array.isArray(validated) ? validated : [validated];

    const organization = c.get("organization");
    // Get all organization seats
    const dbSeats = await searchSeats({
      organizationId: organization.id,
      courseId: courseId,
    });

    // Check if there are any available seats
    const availableSeats = dbSeats.filter(
      (seat) => !seat.learnerId && !seat.assignedAt,
    );

    if (availableSeats.length <= 0) {
      logger.error(
        `No available seats for ${courseId} for organization id ${organization.id}`,
      );

      return c.json(
        {
          message: `No available seats for course with ${courseId}`,
        },
        400,
      );
    }

    const learners = await getOrCreateLearners(input, organization.id);
    // Learner ids that are already assigned should be removed
    // Check in dbSeats if the learnerId is already assigned
    const seatsToBeAssigned = learners
      .filter(
        (learner) => !dbSeats.some((seat) => seat.learnerId === learner.id),
      )
      .map((learner) => learner.id);

    // Remove emails from input that are already assigned
    if (seatsToBeAssigned.length <= 0) {
      logger.error(`All seats are already assigned for ${courseId}`);
      return c.json(
        { error: "All seats are already assigned" },
        { status: 400 },
      );
    }

    if (seatsToBeAssigned.length > availableSeats.length) {
      logger.error(
        `Not enough available seats for ${courseId} for organization id ${organization.id}`,
      );
      return c.json(
        {
          message: "Not enough available seats",
        },
        400,
      );
    }

    // Assign seats
    const assignedSeats = await assignSeats({
      seatsToBeAssigned,
      availableSeats,
      learners,
      course,
    });

    return c.json({ assignedSeats: assignedSeats });
  },
);
