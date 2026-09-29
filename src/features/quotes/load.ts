import { statusArgument } from "@/components/admin/list";
import { toListRows } from "@/features/organizations/list-rows";
import { toQuoteView } from "@/features/quotes/core";
import type { QuoteStatusFilter } from "@/features/quotes/list";
import { listQuotes } from "@/features/quotes/stripe";

export const loadQuotesList = async (filter: {
  status: QuoteStatusFilter;
  customerId?: string;
}) => {
  const quotes = await listQuotes({
    status: statusArgument(filter.status),
    customerId: filter.customerId,
  });

  return toListRows(quotes.map(toQuoteView), "quotes");
};

export type QuoteListRow = Awaited<ReturnType<typeof loadQuotesList>>[number];
