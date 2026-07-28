import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatUnixDateLong } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { QuoteRowActions } from "./row-actions";
import type { TableQuote } from "./table";

export const columns: ColumnDef<TableQuote>[] = [
  {
    accessorKey: "number",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Quote Number
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="ml-4 uppercase">{row.getValue("number")}</div>
    ),
  },
  {
    accessorKey: "statusLabel",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Status
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <Badge variant="secondary">{row.getValue("statusLabel")}</Badge>;
    },
  },
  {
    accessorKey: "amountTotal",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Amount
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return (
        <div>
          {formatCurrencyFromCents(
            row.original.amountTotal,
            row.original.currency,
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "expiresAt",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Expires
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <div>{formatUnixDateLong(row.original.expiresAt)}</div>;
    },
  },
  {
    accessorKey: "actions",
    header: () => <div className="text-right">Actions</div>,
    cell: ({ row }) => {
      const quote = row.original;

      // Expired quotes are still "open" at Stripe but cannot be accepted, so
      // the label (which folds expiry in) is what gates the actions.
      if (quote.statusLabel !== "Open") {
        return <div className="text-right"></div>;
      }

      return (
        <QuoteRowActions
          organizationId={quote.organizationId}
          quoteId={quote.id}
        />
      );
    },
  },
];
