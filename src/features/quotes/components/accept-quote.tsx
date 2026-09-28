"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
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
    <RowAction
      icon={Check}
      label="Accept"
      disabled={isExecuting}
      onClick={() => execute(props)}
    />
  );
};
