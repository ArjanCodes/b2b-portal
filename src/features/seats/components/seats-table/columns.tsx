import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { SeatAccess } from "@/features/seats/components/seat-access";
import { formatDateTimeShort } from "@/lib/helpers/date";
import type { Seat } from "./table";
import { UnassignSeat } from "./unassign";

const DESKTOP_ONLY = { className: "hidden md:table-cell" };

export const getColumns = (courseName: string): ColumnDef<Seat>[] => [
  {
    accessorKey: "name",
    meta: { className: "max-md:w-full" },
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
      <div className="min-w-0 md:ml-4">
        <div className="capitalize">{row.original.name}</div>
        <div className="mt-0.5 break-all text-muted-foreground text-xs lowercase md:hidden">
          {row.original.email}
        </div>
        <div className="mt-0.5 text-muted-foreground text-xs md:hidden">
          Assigned {formatDateTimeShort(row.original.assignedAt)}
        </div>
      </div>
    ),
  },
  {
    accessorKey: "email",
    meta: DESKTOP_ONLY,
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
    meta: DESKTOP_ONLY,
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
