"use server";

import { serverSideFetch } from "@/lib/fetch";
import { parseCsv, parseXlsx } from "@/lib/fileParsers";
import { formData } from "@/lib/zfd";
import { Seat } from "@prisma/client";
import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { z } from "zod";
import { zfd } from "zod-form-data";

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

const bulkSeatAssignmentSchema = formData().pipe(
  z.object({
    bulkUpload: z.instanceof(File),
  }),
);

const bulkSeatAssignmentBindArgsSchema: [productId: z.ZodString] = [z.string()];

export const bulkSeatAssignmentAction = actionClient
  .schema(bulkSeatAssignmentSchema)
  .bindArgsSchemas(bulkSeatAssignmentBindArgsSchema)
  .action(
    async ({
      parsedInput: { bulkUpload },
      bindArgsParsedInputs: [productId],
    }) => {
      const file = bulkUpload as File;

      // Check if file is csv or xlsx
      const isCSV = file.type === "text/csv";
      const isXLSX =
        file.type ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

      let seats = [];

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

      const response = await serverSideFetch(
        `/api/products/${productId}/seats`,
        {
          method: "POST",
          body: JSON.stringify(seats),
        },
      );

      if (!response.ok) {
        // TODO: Better error handling
        throw new ActionError("Failed to assign seat");
      }

      const newSeats = (await response.json()) as Seat[];

      return {
        data: newSeats,
      };
    },
  );

const assignSeatActionSchema = zfd.formData({
  name: zfd.text(),
  email: zfd.text(z.string().email("Please enter a valid email address")),
});

const assignSeatBindArgsSchema: [productId: z.ZodString] = [z.string()];

export const assignSeatAction = actionClient
  .schema(assignSeatActionSchema)
  .bindArgsSchemas(assignSeatBindArgsSchema)
  .action(
    async ({
      parsedInput: { name, email },
      bindArgsParsedInputs: [productId],
    }) => {
      const response = await serverSideFetch(
        `/api/products/${productId}/seats`,
        {
          method: "POST",
          body: JSON.stringify({ name, email }),
        },
      );

      if (!response.ok) {
        // TODO: Better error handling
        throw new ActionError("Failed to assign seat");
      }

      const seats = (await response.json()) as Seat[];

      return {
        data: seats,
      };
    },
  );
