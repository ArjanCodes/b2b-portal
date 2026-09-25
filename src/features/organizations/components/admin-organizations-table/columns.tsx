import type { Column, ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown } from "lucide-react";
import { OrganizationStatusBadge } from "@/features/organizations/components/organization-status-badge";
import { formatDateShort } from "@/lib/helpers/date";
import { cn } from "@/lib/utils";
import type { TableOrganization } from "./data-table";

const SortHeader = (props: {
  column: Column<TableOrganization>;
  label: string;
  align?: "right";
}) => {
  const { column, label, align } = props;
  const sorted = column.getIsSorted();
  const Icon =
    sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "inline-flex h-full items-center gap-1 text-xs font-semibold tracking-[0.01em] text-muted-foreground transition-colors hover:text-foreground",
        align === "right" && "w-full justify-end",
      )}
    >
      {label}
      <Icon className={cn("size-3.5", sorted ? "" : "opacity-50")} />
    </button>
  );
};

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
      <span className="block truncate pl-2 text-sm font-semibold">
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
      <ChevronRight className="ml-auto mr-2 size-4 text-muted-foreground" />
    ),
  },
];
