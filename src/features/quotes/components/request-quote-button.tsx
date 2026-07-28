"use client";

import { FileTextIcon, Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { config } from "@/config";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { requestQuoteAction } from "@/features/quotes/actions";
import { serverErrorMessage } from "@/lib/helpers/server-error";

/**
 * Always rendered by the order page so its server action id stays resolvable;
 * renders nothing while the quote-request flag is off.
 */
export const RequestQuoteButton = () => {
  const { form } = useOrderForm();

  const { execute, isExecuting } = useAction(requestQuoteAction, {
    onSuccess: () => {
      toast.success("Quote request sent");
    },
    onError: ({ error }) => {
      toast.error(
        serverErrorMessage(
          error.serverError,
          "An error occurred while requesting the quote",
        ),
      );
    },
  });

  if (!config.featureFlags.quoteRequestEnabled) {
    return null;
  }

  return (
    <Button
      type="button"
      variant="ghost"
      disabled={isExecuting}
      onClick={() =>
        execute({
          stripeProductId: form.getValues("stripeProductId"),
          quantity: Number(form.getValues("quantity")),
        })
      }
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : (
        <FileTextIcon className="mr-2 size-4" />
      )}
      Request a quote
    </Button>
  );
};
