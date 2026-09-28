"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { RowAction } from "@/components/admin/row-action";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { acceptQuoteAction } from "@/features/quotes/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";

type Props = {
  organizationId: string;
  organizationName: string;
  quoteId: string;
  number: string;
};

export const AcceptQuote = (props: Props) => {
  const { organizationId, organizationName, quoteId, number } = props;
  const router = useRouter();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    acceptQuoteAction,
    {
      successMessage: "Quote accepted",
      errorMessage: "An error occurred while accepting the quote",
      closeOn: "settled",
      onSuccess: () => router.refresh(),
    },
  );

  return (
    <>
      <RowAction icon={Check} label="Accept" onClick={() => setOpen(true)} />
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Accept quote"
        description={`Accept ${number ? `quote ${number.toUpperCase()}` : "this quote"} for ${organizationName}? Stripe generates the invoice from it and this cannot be undone.`}
        confirmLabel="Accept quote"
        confirmVariant="default"
        isExecuting={isExecuting}
        onConfirm={() => executeAsync({ organizationId, quoteId })}
      />
    </>
  );
};
