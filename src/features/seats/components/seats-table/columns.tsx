import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AssignmentStatus } from "@/features/seats/components/assignment-status";
import { isSeatExpired } from "@/features/seats/term";
import { formatDateTimeShort } from "@/lib/helpers/date";
import type { Seat } from "./table";
import { UnassignSeat } from "./unassign";

export const getColumns = (courseName: string): ColumnDef<Seat>[] => [
  {
    accessorKey: "name",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Name
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="ml-4 capitalize">{row.getValue("name")}</div>
    ),
  },
  {
    accessorKey: "email",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Email
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => <div className="lowercase">{row.getValue("email")}</div>,
  },
  {
    accessorKey: "assignedAt",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Assigned
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const assignedAt = row.getValue("assignedAt") as Date;

      return <div>{formatDateTimeShort(assignedAt)}</div>;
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
      const expiresAt = row.getValue("expiresAt") as Date | null;

      if (!expiresAt) {
        return null;
      }

      return (
        <div className="flex items-center gap-2">
          {formatDateTimeShort(expiresAt)}
          {isSeatExpired({ expiresAt }) ? (
            <Badge variant="secondary">Expired</Badge>
          ) : null}
        </div>
      );
    },
  },
  {
    id: "actions",
    enableHiding: false,
    cell: ({ row }) => {
      const seat = row.original;

      if (isSeatExpired(seat)) {
        return null;
      }

      return (
        <AssignmentStatus
          assignedAt={seat.assignedAt}
          durationDays={seat.durationDays}
          undo={<UnassignSeat seat={seat} courseName={courseName} />}
        />
      );
    },
  },
];
