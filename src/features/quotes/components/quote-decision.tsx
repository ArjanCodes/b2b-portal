"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import {
  acceptCustomerQuoteAction,
  declineCustomerQuoteAction,
} from "@/features/quotes/actions";
import type { QuoteView } from "@/features/quotes/core";
import {
  CUSTOMER_QUOTES_PATH,
  type QuoteDecisionKind,
} from "@/features/quotes/decision-link";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

const useDecision = (kind: QuoteDecisionKind, initialOpen: boolean) => {
  const router = useRouter();
  const clearLink = () => {
    if (initialOpen) router.replace(CUSTOMER_QUOTES_PATH, { scroll: false });
  };
  const decision = useConfirmAction(
    kind === "accept" ? acceptCustomerQuoteAction : declineCustomerQuoteAction,
    {
      successMessage: kind === "accept" ? "Quote accepted" : "Quote declined",
      closeOn: "settled",
      initialOpen,
      onSettled: clearLink,
    },
  );
  const { setOpen } = decision;

  return {
    ...decision,
    setOpen: (open: boolean) => {
      setOpen(open);
      if (!open) clearLink();
    },
  };
};

export const QuoteDecision = (props: {
  quote: QuoteView;
  openOnLoad: QuoteDecisionKind | null;
}) => {
  const { quote, openOnLoad } = props;
  const accept = useDecision("accept", openOnLoad === "accept");
  const decline = useDecision("decline", openOnLoad === "decline");
  const label = quote.number || "this quote";
  const total = formatCurrencyFromCents(quote.amountTotal, quote.currency);
  const seats = `${quote.seats} × ${quote.courseName ?? "seats"}`;

  return (
    <div className="flex flex-col items-stretch gap-2 sm:flex-row">
      <Button size="sm" onClick={() => accept.setOpen(true)}>
        Accept
      </Button>
      <Button size="sm" variant="outline" onClick={() => decline.setOpen(true)}>
        Decline
      </Button>
      <ConfirmActionDialog
        open={accept.open}
        onOpenChange={accept.setOpen}
        title={`Accept quote ${label}`}
        description={`You order ${seats} for ${total}. We create the invoice from this quote, and the seats follow as for a direct order. You cannot undo this.`}
        confirmLabel="Accept quote"
        confirmVariant="default"
        isExecuting={accept.isExecuting}
        onConfirm={() => accept.executeAsync({ quoteId: quote.id })}
      />
      <ConfirmActionDialog
        open={decline.open}
        onOpenChange={decline.setOpen}
        title={`Decline quote ${label}`}
        description={`You decline ${seats} for ${total}. The quote is canceled and can no longer be accepted.`}
        confirmLabel="Decline quote"
        isExecuting={decline.isExecuting}
        onConfirm={() => decline.executeAsync({ quoteId: quote.id })}
      />
    </div>
  );
};
