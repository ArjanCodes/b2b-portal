"use client";

import { Download, Loader2 } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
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
import type { QuoteStatusLabel, QuoteView } from "@/features/quotes/core";
import { formatUnixDateShort } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

const STATUS_VARIANTS: Record<QuoteStatusLabel, BadgeProps["variant"]> = {
  Draft: "outline",
  Open: "default",
  Accepted: "secondary",
  Canceled: "outline",
  Expired: "outline",
};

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
      onClick={download}
      aria-label={`Download PDF of quote ${quote.number}`}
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

export const CustomerQuotesTable = (props: { quotes: QuoteView[] }) => {
  const { quotes } = props;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Quote</TableHead>
          <TableHead className="hidden md:table-cell">Status</TableHead>
          <TableHead className="hidden md:table-cell">Expires</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead>
            <span className="sr-only">Download</span>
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
                  {quote.seats} × {quote.courseName ?? "seats"}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground md:hidden">
                  <Badge variant={STATUS_VARIANTS[quote.statusLabel]}>
                    {quote.statusLabel}
                  </Badge>
                  <span>Expires {formatUnixDateShort(quote.expiresAt)}</span>
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <Badge variant={STATUS_VARIANTS[quote.statusLabel]}>
                  {quote.statusLabel}
                </Badge>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {formatUnixDateShort(quote.expiresAt)}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right tabular-nums">
                {formatCurrencyFromCents(quote.amountTotal, quote.currency)}
              </TableCell>
              <TableCell className="text-right">
                {quote.hasPdf ? <DownloadButton quote={quote} /> : null}
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
