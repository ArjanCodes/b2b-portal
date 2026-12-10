import { ChevronRight } from "lucide-react";
import type { DataTableColumnDef } from "@/components/ui/data-table";
import { SortHeader } from "@/components/ui/sort-header";
import { CurrencyLabel } from "@/features/organizations/components/currency-label";
import { OrganizationStatusBadge } from "@/features/organizations/components/organization-status-badge";
import { formatDateShort } from "@/lib/helpers/date";
import type { TableOrganization } from "./data-table";

const DateCell = (props: { date: Date | null }) => (
  <span className="text-meta whitespace-nowrap text-muted-foreground">
    {props.date ? formatDateShort(props.date) : "Never"}
  </span>
);

const HIDE_ON_MOBILE = "hidden md:table-cell";

export const columns: DataTableColumnDef<TableOrganization>[] = [
  {
    accessorKey: "name",
    meta: { width: "auto" },
    header: ({ column }) => <SortHeader column={column} label="Name" />,
    cell: ({ row }) => (
      <span className="block truncate text-sm font-semibold">
        {row.original.name}
      </span>
    ),
  },
  {
    accessorKey: "adminEmail",
    meta: { width: "24%", className: HIDE_ON_MOBILE },
    header: ({ column }) => <SortHeader column={column} label="Admin email" />,
    cell: ({ row }) => (
      <span className="block truncate text-meta text-secondary-foreground">
        {row.original.adminEmail}
      </span>
    ),
  },
  {
    accessorKey: "status",
    size: 100,
    header: ({ column }) => <SortHeader column={column} label="Status" />,
    cell: ({ row }) => <OrganizationStatusBadge status={row.original.status} />,
    filterFn: (row, columnId, statuses: string[]) =>
      statuses.includes(row.getValue(columnId)),
  },
  {
    accessorKey: "currency",
    meta: { className: HIDE_ON_MOBILE },
    size: 90,
    header: ({ column }) => <SortHeader column={column} label="Currency" />,
    cell: ({ row }) => (
      <CurrencyLabel
        currency={row.original.currency}
        className="text-meta text-secondary-foreground"
      />
    ),
  },
  {
    accessorKey: "usersCount",
    meta: { className: HIDE_ON_MOBILE },
    size: 72,
    header: ({ column }) => (
      <SortHeader column={column} label="Users" align="center" />
    ),
    cell: ({ row }) => (
      <span className="block text-center text-sm tabular-nums">
        {row.original.usersCount}
      </span>
    ),
  },
  {
    accessorKey: "seatsCount",
    meta: { className: HIDE_ON_MOBILE },
    size: 72,
    header: ({ column }) => (
      <SortHeader column={column} label="Seats" align="center" />
    ),
    cell: ({ row }) => (
      <span className="block text-center text-sm tabular-nums">
        {row.original.seatsCount}
      </span>
    ),
  },
  {
    accessorKey: "createdAt",
    meta: { className: HIDE_ON_MOBILE },
    size: 110,
    header: ({ column }) => <SortHeader column={column} label="Created" />,
    cell: ({ row }) => <DateCell date={row.original.createdAt} />,
  },
  {
    accessorKey: "lastActive",
    meta: { className: HIDE_ON_MOBILE },
    size: 110,
    header: ({ column }) => <SortHeader column={column} label="Last login" />,
    cell: ({ row }) => <DateCell date={row.original.lastActive} />,
  },
  {
    id: "open",
    size: 40,
    header: () => <span className="sr-only">Open</span>,
    enableSorting: false,
    cell: () => (
      <ChevronRight className="ml-auto size-4 text-muted-foreground" />
    ),
  },
];
