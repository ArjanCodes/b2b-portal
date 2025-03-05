"use server";

import { getOrganizationById } from "@/lib/crud/organizations";
import { getSeatById } from "@/lib/crud/seats";
import { serverSideFetch } from "@/lib/fetch";
import { parseCsv, parseXlsx } from "@/lib/file-parsers";
import { ActionError, authActionClient } from "@/lib/safe-action";
import {
  assignSeatActionSchema,
  bulkSeatAssignmentSchema,
  unassignSeatActionSchema,
} from "@/validations/seat";
import { Seat } from "@prisma/client";
import { revalidatePath } from "next/cache";

export const assignSeatAction = authActionClient
  .schema(assignSeatActionSchema)
  .action(async ({ parsedInput: { seats, courseId }, ctx: { user } }) => {
    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    const response = await serverSideFetch(
      `/api/v0/courses/${courseId}/seats`,
      {
        method: "POST",
        body: JSON.stringify(seats),
      },
    );

    if (!response.ok) {
      const { error } = (await response.json()) as {
        error?: string;
      };

      throw new ActionError(error || "Failed to assign seat(s)");
    }

    const assignedSeats = (await response.json()) as Seat[];

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: assignedSeats,
    };
  });

export const bulkSeatAssignmentAction = authActionClient
  .schema(bulkSeatAssignmentSchema)
  .action(async ({ parsedInput: { bulkUpload, courseId }, ctx: { user } }) => {
    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    const file = bulkUpload;

    // Check if file is csv or xlsx
    const isCSV = file.type === "text/csv";
    const isXLSX =
      file.type ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    let seats: Record<string, string>[] = [];

    if (isCSV) {
      seats = await parseCsv(file, {
        selectedColumns: ["name", "email"],
        delimiter: ",",
      });
    } else if (isXLSX) {
      seats = await parseXlsx(file, {
        selectedColumns: ["name", "email"],
      });
    } else {
      throw new ActionError("File type not supported");
    }

    if (seats.length === 0) {
      throw new ActionError("No seats found in file");
    }

    const response = await serverSideFetch(
      `/api/v0/courses/${courseId}/seats`,
      {
        method: "POST",
        body: JSON.stringify(seats),
      },
    );

    if (!response.ok) {
      const { error } = (await response.json()) as { error?: string };

      throw new ActionError(error || "Failed to assign seat(s)");
    }

    const newSeats = (await response.json()) as Seat[];

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: newSeats,
    };
  });

export const unassignSeatAction = authActionClient
  .schema(unassignSeatActionSchema)
  .action(async ({ parsedInput: { seatId, courseId }, ctx: { user } }) => {
    const organization = await getOrganizationById(user.organizationId);

    if (!organization) {
      throw new ActionError("Organization not found");
    }

    if (!organization.active) {
      throw new ActionError(
        "Your organization is not active yet. Please wait for your account to be approved to take this action.",
      );
    }

    // Check if seat is assigned
    const seat = await getSeatById(seatId);

    if (!seat) {
      throw new ActionError("Seat not found");
    }

    if (!seat.assignedAt) {
      throw new ActionError("Seat is not assigned");
    }

    // Check if grace period has ended
    if (seat.assignedAt.getTime() + 24 * 60 * 60 * 1000 < Date.now()) {
      throw new ActionError("Grace period has ended");
    }

    const response = await serverSideFetch(
      `/api/v0/courses/${courseId}/seats/${seatId}`,
      {
        method: "DELETE",
      },
    );

    if (!response.ok) {
      throw new ActionError("Failed to unassign seat");
    }

    revalidatePath(`/dashboard/courses/${courseId}/seats`);

    return {
      data: seatId,
    };
  });
