"use client";

import { useRouter } from "next/navigation";
import type { HookSafeActionFn } from "next-safe-action/hooks";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  acceptQuoteAction,
  cancelQuoteAction,
} from "@/features/quotes/actions";
import { serverErrorMessage } from "@/lib/helpers/server-error";

type Props = {
  organizationId: string;
  quoteId: string;
};

/**
 * Wraps `useAction` with the success/error toast handling shared by every
 * quote row action: toast, then refresh the current route.
 */
function useQuoteRowAction<
  ServerError,
  S extends z.ZodType,
  ShapedErrors,
  Data,
>(
  action: HookSafeActionFn<ServerError, S, ShapedErrors, Data>,
  successMessage: string,
  errorFallback: string,
) {
  const router = useRouter();

  return useAction(action, {
    onSuccess: () => {
      toast.success(successMessage);
      router.refresh();
    },
    onError: ({ error }) => {
      toast.error(serverErrorMessage(error.serverError, errorFallback));
    },
  });
}

export const QuoteRowActions = (props: Props) => {
  const { organizationId, quoteId } = props;

  const accept = useQuoteRowAction(
    acceptQuoteAction,
    "Quote accepted",
    "An error occurred while accepting the quote",
  );

  const cancel = useQuoteRowAction(
    cancelQuoteAction,
    "Quote canceled",
    "An error occurred while canceling the quote",
  );

  const isExecuting = accept.isExecuting || cancel.isExecuting;

  return (
    <div className="flex justify-end gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={isExecuting}
        onClick={() => accept.execute({ organizationId, quoteId })}
      >
        Accept
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={isExecuting}
        onClick={() => cancel.execute({ organizationId, quoteId })}
      >
        Cancel
      </Button>
    </div>
  );
};
