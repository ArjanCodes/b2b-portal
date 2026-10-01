import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { SeatAccess } from "@/features/seats/components/seat-access";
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
    id: "access",
    accessorFn: (seat) => seat.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY,
    header: ({ column }) => {
      return (
        <div className="text-right">
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Access
            <CaretSortIcon className="ml-2 size-4" />
          </Button>
        </div>
      );
    },
    cell: ({ row }) => {
      const seat = row.original;

      return (
        <SeatAccess
          seat={seat}
          undo={<UnassignSeat seat={seat} courseName={courseName} />}
        />
      );
    },
  },
];
