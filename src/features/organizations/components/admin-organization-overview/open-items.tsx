import {
  InboxGroup,
  InvoiceRow,
  QuoteRow,
} from "@/features/inbox/components/inbox";
import type { OrganizationOpenItems } from "@/features/inbox/load";

type Props = {
  isPending: boolean;
  openItems: OrganizationOpenItems;
};

const Notice = (props: { children: React.ReactNode }) => (
  <section className="grid gap-2">
    <h2 className="text-sm font-semibold text-muted-foreground">Open items</h2>
    <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
      {props.children}
    </p>
  </section>
);

export const OpenItems = (props: Props) => {
  const { isPending, openItems } = props;
  const { draftInvoices, openQuotes } = openItems;

  if (draftInvoices.length === 0 && openQuotes.length === 0) {
    return (
      <Notice>
        {isPending
          ? "A pending organization cannot order until it is activated."
          : "Nothing open."}
      </Notice>
    );
  }

  return (
    <>
      <InboxGroup title="Draft invoices" count={draftInvoices.length}>
        {draftInvoices.map((row) => (
          <InvoiceRow key={row.id} row={row} />
        ))}
      </InboxGroup>
      <InboxGroup title="Open quotes" count={openQuotes.length}>
        {openQuotes.map((row) => (
          <QuoteRow key={row.id} row={row} />
        ))}
      </InboxGroup>
    </>
  );
};
