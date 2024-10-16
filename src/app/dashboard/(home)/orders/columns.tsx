import { Button } from "@/components/ui/button";
import { CaretSortIcon } from "@radix-ui/react-icons";
import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import Stripe from "stripe";

export const columns: ColumnDef<Stripe.Invoice>[] = [
  {
    accessorKey: "product",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Product
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="ml-4 capitalize">
        {row.original.lines.data[0].description}
      </div>
    ),
  },
  {
    accessorKey: "quantity",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Quantity
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="ml-4 capitalize">
        {row.original.lines.data[0].quantity}
      </div>
    ),
  },
  {
    accessorKey: "amount_due",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Amount Due
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const amountDue = (row.getValue("amount_due") as number) || 0;
      if (!amountDue) return null;
      return (
        <div className="lowercase">{`€${(amountDue / 100).toFixed(2)}`}</div>
      );
    },
  },

  {
    accessorKey: "due_date",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Due Date
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const dueDate = row.getValue("due_date") as number;
      if (!dueDate) return null;
      return (
        <div className="capitalize">
          {new Date(dueDate * 1000).toLocaleDateString("en-US", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </div>
      );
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
    cell: ({ row }) => (
      <div className="capitalize">{row.getValue("status")}</div>
    ),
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
    cell: ({ row }) => {
      const customFields = row.original.custom_fields;
      const referenceField = (customFields || []).find(
        (field) => field.name === "Reference",
      );
      return <div>{referenceField?.value}</div>;
    },
  },

  {
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => {
      const invoice = row.original;
      return (
        <div className="flex items-center justify-end gap-2">
          <Button asChild size="sm" onClick={(e) => e.stopPropagation()}>
            <Link href={invoice.hosted_invoice_url || ""} target="_blank">
              View Invoice
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="outline"
            onClick={(e) => e.stopPropagation()}
          >
            <Link href={invoice.invoice_pdf || ""}>Download Invoice</Link>
          </Button>
        </div>
      );
    },
  },
];
