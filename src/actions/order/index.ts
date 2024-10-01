"use server";

import { authActionClient } from "@/lib/safe-action";
import { createOrderActionSchema } from "@/validations/order";

export const createOrderAction = authActionClient
  .schema(createOrderActionSchema)
  .action(async ({ parsedInput }) => {
    console.log(parsedInput);
  });
