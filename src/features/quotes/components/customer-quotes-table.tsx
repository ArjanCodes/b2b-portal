"use client";

import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useQuotePdfDownload } from "@/features/quotes/components/download-quote-pdf";
import { QuoteDecision } from "@/features/quotes/components/quote-decision";
import { QuoteStatusPill } from "@/features/quotes/components/quote-status-pill";
import type { QuoteView } from "@/features/quotes/core";
import type { QuoteDecisionLink } from "@/features/quotes/decision-link";
import { formatUnixDate } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

const DownloadButton = (props: { quote: QuoteView }) => {
  const { quote } = props;
  const { download, isDownloading } = useQuotePdfDownload(
    `/dashboard/organization/quotes/${quote.id}/pdf`,
    quote.number || quote.id,
  );

  return (
    <Button
      size="sm"
      variant="outline"
      disabled={isDownloading}
      aria-busy={isDownloading || undefined}
      onClick={download}
      aria-label={`Download PDF of quote ${quote.number || quote.id}`}
    >
      {isDownloading ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Download className="size-4" />
      )}
      <span className="ml-1.5 hidden sm:inline">PDF</span>
    </Button>
  );
};

export const CustomerQuotesTable = (props: {
  quotes: QuoteView[];
  decisionLink: QuoteDecisionLink | null;
}) => {
  const { quotes, decisionLink } = props;

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table className="[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4 [&_th]:text-xs [&_th]:font-semibold">
        <TableHeader>
          <TableRow>
            <TableHead>Quote</TableHead>
            <TableHead className="hidden md:table-cell">Status</TableHead>
            <TableHead className="hidden md:table-cell">Expires</TableHead>
            <TableHead className="hidden text-right md:table-cell">
              Total
            </TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {quotes.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={5}
                className="h-24 text-center text-muted-foreground"
              >
                No quotes yet. Use "Get a quote" on a course's order page.
              </TableCell>
            </TableRow>
          ) : (
            quotes.map((quote) => (
              <TableRow key={quote.id}>
                <TableCell className="[overflow-wrap:anywhere]">
                  <div className="font-medium">{quote.number || "Draft"}</div>
                  <div className="text-muted-foreground">
                    {quote.lineSummary}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:hidden">
                    <QuoteStatusPill status={quote.statusLabel} />
                    <span>Expires {formatUnixDate(quote.expiresAt)}</span>
                  </div>
                  <div className="mt-1 font-medium tabular-nums md:hidden">
                    {formatCurrencyFromCents(quote.amountTotal, quote.currency)}
                  </div>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <QuoteStatusPill status={quote.statusLabel} />
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {formatUnixDate(quote.expiresAt)}
                </TableCell>
                <TableCell className="hidden whitespace-nowrap text-right tabular-nums md:table-cell">
                  {formatCurrencyFromCents(quote.amountTotal, quote.currency)}
                </TableCell>
                <TableCell>
                  <div className="flex flex-col items-end gap-2 sm:flex-row sm:justify-end">
                    {quote.statusLabel === "Open" ? (
                      <QuoteDecision
                        quote={quote}
                        openOnLoad={
                          decisionLink?.quoteId === quote.id
                            ? decisionLink.kind
                            : null
                        }
                      />
                    ) : null}
                    {quote.hasPdf ? <DownloadButton quote={quote} /> : null}
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};
