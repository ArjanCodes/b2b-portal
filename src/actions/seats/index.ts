"use server";

import { getSeatById } from "@/lib/crud/seats";
import { serverSideFetch } from "@/lib/fetch";
import { parseCsv, parseXlsx } from "@/lib/file-parsers";
import { ActionError, authActionClient } from "@/lib/safe-action";
import {
  assignSeatActionSchema,
  assignSeatBindArgsSchema,
  bulkSeatAssignmentBindArgsSchema,
  bulkSeatAssignmentSchema,
  bulkUnassignSeatActionSchema,
  unassignSeatActionSchema,
} from "@/validations/seats";
import { Seat } from "@prisma/client";
import { revalidatePath } from "next/cache";

export const assignSeatAction = authActionClient
  .schema(assignSeatActionSchema)
  .bindArgsSchemas(assignSeatBindArgsSchema)
  .action(async ({ parsedInput, bindArgsParsedInputs: [productId] }) => {
    const response = await serverSideFetch(
      `/api/v0/products/${productId}/seats`,
      {
        method: "POST",
        body: JSON.stringify(parsedInput.seats),
      },
    );

    if (!response.ok) {
      const { error } = (await response.json()) as {
        error?: string;
      };

      throw new ActionError(error || "Failed to assign seat(s)");
    }

    const seats = (await response.json()) as Seat[];

    revalidatePath(`/dashboard/products/${productId}/seats`);

    return {
      data: seats,
    };
  });
export const bulkSeatAssignmentAction = authActionClient
  .schema(bulkSeatAssignmentSchema)
  .bindArgsSchemas(bulkSeatAssignmentBindArgsSchema)
  .action(
    async ({
      parsedInput: { bulkUpload },
      bindArgsParsedInputs: [productId],
    }) => {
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
        `/api/v0/products/${productId}/seats`,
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

      revalidatePath(`/dashboard/products/${productId}/seats`);

      return {
        data: newSeats,
      };
    },
  );

export const unassignSeatAction = authActionClient
  .schema(unassignSeatActionSchema)
  .action(async ({ parsedInput: { seatId, productId } }) => {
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
      `/api/v0/products/${productId}/seats/${seatId}`,
      {
        method: "DELETE",
      },
    );

    if (!response.ok) {
      throw new ActionError("Failed to unassign seat");
    }

    revalidatePath(`/dashboard/products/${productId}/seats`);

    return {
      data: seatId,
    };
  });

export const bulkUnassignSeatsAction = authActionClient
  .schema(bulkUnassignSeatActionSchema)
  .action(async ({ parsedInput: { seatIds, productId } }) => {
    const response = await serverSideFetch(
      `/api/v0/products/${productId}/seats`,
      {
        method: "DELETE",
        body: JSON.stringify({
          seatIds,
          productId,
        }),
      },
    );

    if (!response.ok) {
      throw new ActionError("Failed to assign seat");
    }

    const newSeats = (await response.json()) as Seat[];

    revalidatePath(`/dashboard/products/${productId}/seats`);

    return {
      data: newSeats,
    };
  });
