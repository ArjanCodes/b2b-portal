import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { InvoiceView } from "@/features/billing/core";
import { customerOrderStatus } from "@/features/billing/status";
import { formatUnixDate } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

const DESKTOP_ONLY = { className: "hidden md:table-cell" };

const InvoiceStatus = ({ invoice }: { invoice: InvoiceView }) =>
  invoice.status === "open" && invoice.dueDate ? (
    <span>Due on {formatUnixDate(invoice.dueDate)}</span>
  ) : (
    <span>{customerOrderStatus(invoice.status)}</span>
  );

const InvoiceAction = ({ invoice }: { invoice: InvoiceView }) => {
  if (invoice.status === "draft") {
    return null;
  }

  return invoice.status === "paid" ? (
    <Button
      asChild
      size="sm"
      variant="outline"
      onClick={(e) => e.stopPropagation()}
    >
      <Link href={invoice.invoicePdf || ""}>Download invoice</Link>
    </Button>
  ) : (
    <Button asChild size="sm" onClick={(e) => e.stopPropagation()}>
      <Link href={invoice.hostedInvoiceUrl || ""} target="_blank">
        Pay invoice
      </Link>
    </Button>
  );
};

export const columns: ColumnDef<InvoiceView>[] = [
  {
    accessorKey: "firstLineDescription",
    meta: { className: "max-md:w-full" },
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
    cell: ({ row }) => {
      const invoice = row.original;

      return (
        <div className="min-w-0 md:ml-4">
          <div className="wrap-anywhere capitalize">
            {invoice.firstLineDescription}
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-2 text-muted-foreground text-xs md:hidden">
            <span>{formatUnixDate(invoice.createdAt)}</span>
            <InvoiceStatus invoice={invoice} />
          </div>
          {invoice.reference ? (
            <div className="mt-0.5 break-all text-muted-foreground text-xs md:hidden">
              {invoice.reference}
            </div>
          ) : null}
          <div className="pt-2 empty:hidden md:hidden">
            <InvoiceAction invoice={invoice} />
          </div>
        </div>
      );
    },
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
    meta: DESKTOP_ONLY,
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Order date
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
    meta: DESKTOP_ONLY,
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
    cell: ({ row }) => <InvoiceStatus invoice={row.original} />,
  },
  {
    accessorKey: "reference",
    meta: DESKTOP_ONLY,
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
    meta: DESKTOP_ONLY,
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex items-center justify-end gap-2">
        <InvoiceAction invoice={row.original} />
      </div>
    ),
  },
];
