import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { InvoiceView } from "@/features/billing/core";
import { customerOrderStatus } from "@/features/billing/status";
import { formatUnixDate } from "@/lib/helpers/date";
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
      return <div>{formatUnixDate(createdAt)}</div>;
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

      return invoice.status === "open" && invoice.dueDate ? (
        <span>Due on {formatUnixDate(invoice.dueDate)}</span>
      ) : (
        <div>{customerOrderStatus(invoice.status)}</div>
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
        <div className="flex items-center justify-end gap-2">
          {invoice.status === "paid" ? (
            <Button
              asChild
              size="sm"
              variant="outline"
              onClick={(e) => e.stopPropagation()}
            >
              <Link href={invoice.invoicePdf || ""}>Download Invoice</Link>
            </Button>
          ) : (
            <Button asChild size="sm" onClick={(e) => e.stopPropagation()}>
              <Link href={invoice.hostedInvoiceUrl || ""} target="_blank">
                Pay Invoice
              </Link>
            </Button>
          )}
        </div>
      );
    },
  },
];
