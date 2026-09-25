import { CircleCheck } from "lucide-react";
import { ListCard } from "@/components/admin/list-rows";
import { InvoiceRow, QuoteRow } from "@/features/inbox/components/inbox";
import type { OrganizationOpenItems } from "@/features/inbox/load";

type Props = {
  isPending: boolean;
  openItems: OrganizationOpenItems;
};

export const OpenItems = (props: Props) => {
  const { isPending, openItems } = props;
  const { draftInvoices, openQuotes } = openItems;

  return (
    <ListCard
      title="Open items"
      count={draftInvoices.length + openQuotes.length}
      hint="Same rows as the Inbox, filtered to this organization"
      empty={
        <p className="flex items-center gap-2 px-4 py-[22px] text-sm text-muted-foreground">
          <CircleCheck className="size-4 shrink-0" />
          {isPending
            ? "Nothing open. A pending organization cannot order or assign seats until it is activated."
            : "Nothing open."}
        </p>
      }
    >
      {draftInvoices.map((row) => (
        <InvoiceRow key={row.id} row={row} lead="Draft invoice" />
      ))}
      {openQuotes.map((row) => (
        <QuoteRow key={row.id} row={row} lead="Open quote" />
      ))}
    </ListCard>
  );
};
