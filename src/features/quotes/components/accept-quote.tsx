"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { acceptQuoteAction } from "@/features/quotes/actions";
import { serverErrorMessage } from "@/lib/helpers/server-error";

type Props = {
  organizationId: string;
  quoteId: string;
};

export const AcceptQuote = (props: Props) => {
  const router = useRouter();

  const { execute, isExecuting } = useAction(acceptQuoteAction, {
    onSuccess: () => {
      toast.success("Quote accepted");
      router.refresh();
    },
    onError: ({ error }) => {
      toast.error(
        serverErrorMessage(
          error.serverError,
          "An error occurred while accepting the quote",
        ),
      );
    },
  });

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={isExecuting}
      onClick={() => execute(props)}
    >
      {isExecuting ? <Loader2 className="size-3.5 animate-spin" /> : null}
      Accept
    </Button>
  );
};
