import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import { CreditCardIcon, DownloadIcon } from "lucide-react";
import { RowActionLink } from "@/components/admin/row-action";
import { Button } from "@/components/ui/button";
import type { InvoiceView } from "@/features/billing/core";
import { formatUnixDateShort } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

export const columns: ColumnDef<InvoiceView>[] = [
  {
    accessorKey: "firstLineDescription",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Course
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="ml-4 capitalize">{row.original.firstLineDescription}</div>
    ),
  },
  {
    accessorKey: "amountDue",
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
      const { amountDue } = row.original;
      if (!amountDue) return null;
      return (
        <div>{formatCurrencyFromCents(amountDue, row.original.currency)}</div>
      );
    },
  },

  {
    accessorKey: "createdAt",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Order Date
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const { createdAt } = row.original;
      if (!createdAt) return null;
      return <div className="capitalize">{formatUnixDateShort(createdAt)}</div>;
    },
  },
  {
    accessorKey: "status",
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
      const invoice = row.original;

      return invoice.status === "open" ? (
        invoice.dueDate && (
          <span>Due on {formatUnixDateShort(invoice.dueDate)}</span>
        )
      ) : (
        <div className="capitalize">{invoice.status}</div>
      );
    },
  },
  {
    accessorKey: "reference",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Reference
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => <div>{row.original.reference}</div>,
  },

  {
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => {
      const invoice = row.original;

      if (invoice && invoice.status === "draft") {
        return;
      }
      return (
        <div className="flex items-center justify-end">
          {invoice.status === "paid" ? (
            <RowActionLink
              icon={DownloadIcon}
              label="Download invoice"
              href={invoice.invoicePdf || ""}
              target={undefined}
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <RowActionLink
              icon={CreditCardIcon}
              label="Pay invoice"
              href={invoice.hostedInvoiceUrl || ""}
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      );
    },
  },
];
