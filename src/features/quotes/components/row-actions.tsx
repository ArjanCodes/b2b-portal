"use client";

import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  acceptQuoteAction,
  cancelQuoteAction,
} from "@/features/quotes/actions";

type Props = {
  organizationId: string;
  quoteId: string;
};

export const QuoteRowActions = (props: Props) => {
  const { organizationId, quoteId } = props;

  const router = useRouter();

  const accept = useAction(acceptQuoteAction, {
    onSuccess: () => {
      toast.success("Quote accepted");
      router.refresh();
    },
    onError: ({ error }) => {
      toast.error(
        (typeof error.serverError === "string" && error.serverError) ||
          "An error occurred while accepting the quote",
      );
    },
  });

  const cancel = useAction(cancelQuoteAction, {
    onSuccess: () => {
      toast.success("Quote canceled");
      router.refresh();
    },
    onError: ({ error }) => {
      toast.error(
        (typeof error.serverError === "string" && error.serverError) ||
          "An error occurred while canceling the quote",
      );
    },
  });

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
