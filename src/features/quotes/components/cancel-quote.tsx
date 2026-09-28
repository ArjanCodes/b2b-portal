"use client";

import { Ban } from "lucide-react";
import { RowAction } from "@/components/admin/row-action";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { cancelQuoteAction } from "@/features/quotes/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
  organizationName: string;
  quoteId: string;
  number: string;
};

export const CancelQuote = (props: Props) => {
  const { organizationId, organizationName, quoteId, number } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    cancelQuoteAction,
    {
      successMessage: "Quote canceled",
      errorMessage: "An error occurred while canceling the quote",
      closeOn: "settled",
    },
  );

  return (
    <>
      <RowAction
        icon={Ban}
        label="Cancel"
        danger
        onClick={() => setOpen(true)}
      />
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Cancel quote"
        description={`Cancel ${number ? `quote ${number.toUpperCase()}` : "this quote"} for ${organizationName}? The customer can no longer accept it.`}
        confirmLabel="Cancel quote"
        isExecuting={isExecuting}
        onConfirm={() => executeAsync({ organizationId, quoteId })}
      />
    </>
  );
};
