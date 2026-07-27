"use server";

import {
  createQuoteSchema,
  quoteIdSchema,
  requestQuoteSchema,
} from "@/features/quotes/schema";
import {
  ActionError,
  activeOrganizationActionClient,
  sysAdminActionClient,
} from "@/lib/safe-action";

/**
 * Contract stubs; behavior is pinned by `actions.test.ts` and
 * `tests/api/quotes.spec.ts`, implementation pending.
 */

export const createQuoteAction = sysAdminActionClient
  .inputSchema(createQuoteSchema)
  .action(async () => {
    throw new ActionError("Not implemented");
  });

export const acceptQuoteAction = sysAdminActionClient
  .inputSchema(quoteIdSchema)
  .action(async () => {
    throw new ActionError("Not implemented");
  });

export const cancelQuoteAction = sysAdminActionClient
  .inputSchema(quoteIdSchema)
  .action(async () => {
    throw new ActionError("Not implemented");
  });

export const requestQuoteAction = activeOrganizationActionClient
  .inputSchema(requestQuoteSchema)
  .action(async () => {
    throw new ActionError("Not implemented");
  });
