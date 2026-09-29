import type { ColumnDef } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { SortHeader } from "@/components/admin/sort-header";
import { OrganizationStatusBadge } from "@/features/organizations/components/organization-status-badge";
import { formatDateShort } from "@/lib/helpers/date";
import type { TableOrganization } from "./data-table";

const DateCell = (props: { date: Date | null }) => (
  <span className="text-[13px] whitespace-nowrap text-muted-foreground">
    {props.date ? formatDateShort(props.date) : "Never"}
  </span>
);

export const columns: ColumnDef<TableOrganization>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortHeader column={column} label="Name" />,
    cell: ({ row }) => (
      <span className="block truncate text-sm font-semibold">
        {row.original.name}
      </span>
    ),
  },
  {
    accessorKey: "adminEmail",
    header: ({ column }) => <SortHeader column={column} label="Admin email" />,
    cell: ({ row }) => (
      <span className="block truncate text-[13px] text-secondary-foreground">
        {row.original.adminEmail}
      </span>
    ),
  },
  {
    accessorKey: "status",
    size: 110,
    header: ({ column }) => <SortHeader column={column} label="Status" />,
    cell: ({ row }) => <OrganizationStatusBadge status={row.original.status} />,
    filterFn: (row, columnId, statuses: string[]) =>
      statuses.includes(row.getValue(columnId)),
  },
  {
    accessorKey: "usersCount",
    size: 80,
    header: ({ column }) => (
      <SortHeader column={column} label="Users" align="right" />
    ),
    cell: ({ row }) => (
      <span className="block text-right text-sm tabular-nums">
        {row.original.usersCount}
      </span>
    ),
  },
  {
    accessorKey: "seatsCount",
    size: 80,
    header: ({ column }) => (
      <SortHeader column={column} label="Seats" align="right" />
    ),
    cell: ({ row }) => (
      <span className="block text-right text-sm tabular-nums">
        {row.original.seatsCount}
      </span>
    ),
  },
  {
    accessorKey: "createdAt",
    size: 130,
    header: ({ column }) => <SortHeader column={column} label="Created" />,
    cell: ({ row }) => <DateCell date={row.original.createdAt} />,
  },
  {
    accessorKey: "lastActive",
    size: 130,
    header: ({ column }) => <SortHeader column={column} label="Last login" />,
    cell: ({ row }) => <DateCell date={row.original.lastActive} />,
  },
  {
    id: "open",
    size: 40,
    header: () => null,
    enableSorting: false,
    cell: () => (
      <ChevronRight className="ml-auto size-4 text-muted-foreground" />
    ),
  },
];
