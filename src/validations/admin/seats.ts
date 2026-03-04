import { z } from "zod";

export const createEmptySeatsSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  courseId: z.string().min(1, {
    message: "Course ID is required",
  }),
  seats: z.coerce
    .number()
    .int()
    .min(1, {
      message: "Please provide a valid number of seats",
    })
    .max(100),
});

export const assignSeatSchema = z.object({
  seatId: z.string().min(1, {
    message: "Seat ID is required",
  }),
  courseId: z.string().min(1, {
    message: "Course ID is required",
  }),
  name: z.string().min(2, {
    message: "Name is required and must be at least 2 characters",
  }),
  email: z.string().email({ message: "Please provide a valid email address" }),
});

export const revokeSeatSchema = z.object({
  seatId: z.string().min(1, {
    message: "Seat ID is required",
  }),
});

export const deleteSeatsSchema = z.object({
  organizationId: z.string().min(1, {
    message: "Organization ID is required",
  }),
  seats: z.array(
    z.object({
      id: z.string().min(1, {
        message: "Seat ID is required",
      }),
      courseId: z.string().min(1, {
        message: "Course ID is required",
      }),
    }),
  ),
});
