"use server";

import {
  createSafeActionClient,
  DEFAULT_SERVER_ERROR_MESSAGE,
} from "next-safe-action";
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
