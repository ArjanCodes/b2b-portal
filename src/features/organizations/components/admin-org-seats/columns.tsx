import { Badge } from "@/components/ui/badge";
import type {
  DataTableColumnDef,
  DataTableInstance,
} from "@/components/ui/data-table";
import { SortHeader } from "@/components/ui/sort-header";
import { formatDateShort } from "@/lib/helpers/date";
import { AssignSeat } from "./assign";
import { DeleteSeat } from "./delete";
import { RevokeSeat } from "./revoke";
import {
  canSelect,
  canSelectAll,
  type SeatKind,
  seatKind,
  selectionKind,
} from "./selection";
import type { SeatRow } from "./table";

const DESKTOP_ONLY = "hidden md:table-cell";

const checkboxClassName =
  "size-4 cursor-pointer accent-primary disabled:cursor-not-allowed disabled:opacity-30";

export const currentSelectionKind = (table: DataTableInstance<SeatRow>) =>
  selectionKind(
    table.getCoreRowModel().rows.map((row) => row.original),
    Object.keys(table.atoms.rowSelection.get()),
  );

export const columns: DataTableColumnDef<SeatRow>[] = [
  {
    id: "select",
    size: 44,
    enableSorting: false,
    enableGlobalFilter: false,
    header: ({ table }) => {
      const pageRows = table.getRowModel().rows;
      const enabled = canSelectAll(
        pageRows.map((row) => row.original),
        currentSelectionKind(table),
      );
      const allSelected = table.getIsAllPageRowsSelected();

      return (
        <input
          type="checkbox"
          aria-label="Select all seats on this page"
          className={checkboxClassName}
          disabled={!enabled}
          checked={enabled && allSelected}
          ref={(input) => {
            if (input) {
              input.indeterminate =
                !allSelected && table.getIsSomePageRowsSelected();
            }
          }}
          onChange={(event) =>
            table.toggleAllPageRowsSelected(event.target.checked)
          }
        />
      );
    },
    cell: ({ row, table }) => (
      <input
        type="checkbox"
        aria-label={`Select seat for ${row.original.courseName}${row.original.learner ? ` held by ${row.original.learner.name}` : ""}`}
        className={checkboxClassName}
        disabled={!canSelect(row.original, currentSelectionKind(table))}
        checked={row.getIsSelected()}
        onChange={(event) => row.toggleSelected(event.target.checked)}
      />
    ),
  },
  {
    id: "kind",
    accessorFn: (seat) => (seatKind(seat) === "unassigned" ? 0 : 1),
    enableGlobalFilter: false,
    filterFn: (row, _columnId, kind: SeatKind) =>
      seatKind(row.original) === kind,
  },
  {
    id: "course",
    meta: { width: "auto", className: DESKTOP_ONLY },
    accessorFn: (seat) => seat.courseName,
    enableGlobalFilter: false,
    header: ({ column }) => <SortHeader column={column} label="Course" />,
    cell: ({ row }) => (
      <span className="block truncate text-sm">{row.original.courseName}</span>
    ),
    filterFn: (row, columnId, courses: string[]) =>
      courses.includes(row.getValue(columnId)),
  },
  {
    id: "learner",
    meta: { width: "auto" },
    accessorFn: (seat) =>
      seat.learner ? `${seat.learner.name} ${seat.learner.email}` : "",
    header: ({ column }) => <SortHeader column={column} label="Learner" />,
    cell: ({ row }) => {
      const { learner } = row.original;

      const course = (
        <p className="truncate text-meta text-muted-foreground md:hidden">
          {row.original.courseName}
        </p>
      );

      if (!learner) {
        return (
          <div className="min-w-0">
            <span className="text-sm text-muted-foreground italic">
              Unassigned
            </span>
            {course}
          </div>
        );
      }

      return (
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{learner.name}</p>
          <p className="truncate text-meta text-muted-foreground">
            {learner.email}
          </p>
          {course}
        </div>
      );
    },
  },
  {
    accessorKey: "assignedAt",
    meta: { className: DESKTOP_ONLY },
    size: 120,
    enableGlobalFilter: false,
    header: ({ column }) => <SortHeader column={column} label="Assigned" />,
    cell: ({ row }) =>
      row.original.assignedAt ? (
        <span className="text-meta whitespace-nowrap text-muted-foreground">
          {formatDateShort(row.original.assignedAt)}
        </span>
      ) : null,
  },
  {
    accessorKey: "expiresAt",
    meta: { className: DESKTOP_ONLY },
    size: 190,
    enableGlobalFilter: false,
    header: ({ column }) => <SortHeader column={column} label="Expires" />,
    cell: ({ row }) => {
      const { expiresAt } = row.original;

      if (!expiresAt) {
        return null;
      }

      return (
        <div className="flex items-center gap-2">
          <span className="text-meta whitespace-nowrap text-muted-foreground">
            {formatDateShort(expiresAt)}
          </span>
          {row.original.state === "expired" ? (
            <Badge variant="secondary">Expired</Badge>
          ) : null}
        </div>
      );
    },
  },
  {
    id: "actions",
    size: 200,
    enableSorting: false,
    enableGlobalFilter: false,
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => {
      switch (row.original.state) {
        case "expired":
          return null;
        case "available":
          return (
            <div className="flex justify-end gap-1">
              <AssignSeat seat={row.original} />
              <DeleteSeat seat={row.original} />
            </div>
          );
        case "assigned":
          return (
            <div className="flex justify-end gap-1">
              <RevokeSeat seat={row.original} />
            </div>
          );
      }
    },
  },
];
