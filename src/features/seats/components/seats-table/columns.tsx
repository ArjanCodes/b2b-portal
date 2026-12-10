import type { DataTableColumnDef } from "@/components/ui/data-table";
import { SortHeader } from "@/components/ui/sort-header";
import { SeatAccess } from "@/features/seats/components/seat-access";
import { formatDateTimeShort } from "@/lib/helpers/date";
import type { Seat } from "./table";
import { UnassignSeat } from "./unassign";

const DESKTOP_ONLY = { className: "hidden md:table-cell" };

export const getColumns = (courseName: string): DataTableColumnDef<Seat>[] => [
  {
    accessorKey: "name",
    meta: { className: "max-md:w-full" },
    header: ({ column }) => <SortHeader column={column} label="Name" />,
    cell: ({ row }) => (
      <div className="min-w-0">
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
    header: ({ column }) => <SortHeader column={column} label="Email" />,
    cell: ({ row }) => <div className="lowercase">{row.getValue("email")}</div>,
  },
  {
    accessorKey: "assignedAt",
    meta: DESKTOP_ONLY,
    header: ({ column }) => <SortHeader column={column} label="Assigned" />,
    cell: ({ row }) => {
      const assignedAt = row.getValue("assignedAt") as Date;

      return <div>{formatDateTimeShort(assignedAt)}</div>;
    },
  },
  {
    id: "access",
    accessorFn: (seat) => seat.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY,
    header: ({ column }) => (
      <SortHeader column={column} label="Access" align="right" />
    ),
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
