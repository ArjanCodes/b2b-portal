import { CaretSortIcon } from "@radix-ui/react-icons";
import type { Column, ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { OrganizationStatusBadge } from "@/features/organizations/components/organization-status-badge";
import { formatDateTime } from "@/lib/helpers/date";
import type { TableOrganization } from "./data-table";

const SortHeader = (props: {
  column: Column<TableOrganization>;
  label: string;
}) => {
  const { column, label } = props;

  return (
    <Button
      variant="ghost"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
    >
      {label}
      <CaretSortIcon className="ml-2 size-4" />
    </Button>
  );
};

const DateCell = (props: { date: Date | null }) =>
  props.date ? <div>{formatDateTime(props.date)}</div> : <div>N/A</div>;

export const columns: ColumnDef<TableOrganization>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => <SortHeader column={column} label="Name" />,
    cell: ({ row }) => (
      <div className="ml-4 font-medium capitalize">{row.original.name}</div>
    ),
  },
  {
    accessorKey: "adminEmail",
    header: ({ column }) => <SortHeader column={column} label="Admin email" />,
    cell: ({ row }) => (
      <div className="lowercase">{row.original.adminEmail}</div>
    ),
  },
  {
    accessorKey: "status",
    header: ({ column }) => <SortHeader column={column} label="Status" />,
    cell: ({ row }) => <OrganizationStatusBadge status={row.original.status} />,
    filterFn: (row, columnId, statuses: string[]) =>
      statuses.includes(row.getValue(columnId)),
  },
  {
    accessorKey: "usersCount",
    header: ({ column }) => (
      <div className="flex justify-end">
        <SortHeader column={column} label="Users" />
      </div>
    ),
    cell: ({ row }) => (
      <div className="pr-4 text-right tabular-nums">
        {row.original.usersCount}
      </div>
    ),
  },
  {
    accessorKey: "seatsCount",
    header: ({ column }) => (
      <div className="flex justify-end">
        <SortHeader column={column} label="Seats" />
      </div>
    ),
    cell: ({ row }) => (
      <div className="pr-4 text-right tabular-nums">
        {row.original.seatsCount}
      </div>
    ),
  },
  {
    accessorKey: "createdAt",
    header: ({ column }) => <SortHeader column={column} label="Created" />,
    cell: ({ row }) => <DateCell date={row.original.createdAt} />,
  },
  {
    accessorKey: "lastActive",
    header: ({ column }) => <SortHeader column={column} label="Last login" />,
    cell: ({ row }) => <DateCell date={row.original.lastActive} />,
  },
];
