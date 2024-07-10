"use server";

import { serverSideFetch } from "@/lib/fetch";
import { Seat } from "@prisma/client";
import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
import { z } from "zod";
import { zfd } from "zod-form-data";

const readFileActionSchema = zfd.formData({
  bulkUpload: zfd.file(),
});

class ActionError extends Error {}

const actionClient = createSafeActionClient({
  handleReturnedServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const readFileAction = actionClient
  .schema(readFileActionSchema)
  .action(async ({ parsedInput: { bulkUpload } }) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log("File name: ", bulkUpload.name, "File type: ", bulkUpload.type);
    return {
      ok: true,
    };
  });

const assignSeatActionSchema = zfd.formData({
  name: zfd.text(),
  email: zfd.text(z.string().email("Please enter a valid email address")),
});

export const assignSeatAction = actionClient
  .schema(assignSeatActionSchema)
  .action(async ({ parsedInput: { name, email } }) => {
    const response = await serverSideFetch("/api/products/1/seats", {
      method: "POST",
      body: JSON.stringify({ name, email }),
    });

    if (!response.ok) {
      // TODO: Better error handling
      throw new ActionError("Failed to assign seat");
    }

    const seats = (await response.json()) as Seat[];

    return {
      data: seats,
    };
  });
