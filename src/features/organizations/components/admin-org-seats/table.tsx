"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { ADMIN_TABLE, ListToolbar } from "@/components/admin/list-rows";
import { Button } from "@/components/ui/button";
import type { DataTableInstance } from "@/components/ui/data-table";
import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { DataTableFacetedFilter } from "@/features/organizations/components/admin-organizations-table/filter";
import type { SeatState } from "@/features/seats/term";
import { cn } from "@/lib/utils";
import { AssignSeatDialog } from "./assign";
import { columns, currentSelectionKind } from "./columns";
import { DeleteSeats } from "./delete";
import { RevokeSeats } from "./revoke";
import {
  canSelect,
  pluralizeSeats,
  type SeatKind,
  seatKind,
} from "./selection";

export type SeatRow = {
  id: string;
  courseId: string;
  courseName: string;
  learner: { name: string; email: string } | null;
  assignedAt: Date | null;
  expiresAt: Date | null;
  state: SeatState;
};

const chips: { label: string; kind: SeatKind | null }[] = [
  { label: "All", kind: null },
  { label: "Assigned", kind: "assigned" },
  { label: "Unassigned", kind: "unassigned" },
];

const resetSelection = (table: DataTableInstance<SeatRow>) => {
  table.resetRowSelection();
  table.setPageIndex(0);
};

const Toolbar = (props: {
  table: DataTableInstance<SeatRow>;
  data: SeatRow[];
}) => {
  const { table, data } = props;
  const kindColumn = table.getColumn("kind");
  const activeKind =
    (kindColumn?.getFilterValue() as SeatKind | undefined) ?? null;
  const courseNames = [...new Set(data.map((seat) => seat.courseName))].sort();

  const count = (kind: SeatKind | null) =>
    kind ? data.filter((seat) => seatKind(seat) === kind).length : data.length;

  return (
    <ListToolbar
      action={
        <DataTableSearch
          table={table}
          label="Filter seats"
          placeholder="Search learner or email"
          className="w-full max-w-none sm:w-[260px]"
        />
      }
    >
      <fieldset
        aria-label="Seat status"
        className="inline-flex rounded-lg border bg-card p-0.5"
      >
        {chips.map((chip) => {
          const isActive = chip.kind === activeKind;

          return (
            <button
              key={chip.label}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                kindColumn?.setFilterValue(chip.kind ?? undefined);
                resetSelection(table);
              }}
              className={cn(
                "inline-flex h-[30px] items-center gap-1.5 rounded-md px-3 text-meta transition-colors",
                isActive
                  ? "bg-muted font-semibold text-foreground"
                  : "bg-transparent text-secondary-foreground hover:text-foreground",
              )}
            >
              {chip.label}{" "}
              <span className="tabular-nums">{count(chip.kind)}</span>
            </button>
          );
        })}
      </fieldset>
      <DataTableFacetedFilter
        column={table.getColumn("course")}
        title="Course"
        options={courseNames.map((name) => ({ label: name, value: name }))}
        onFilterChange={() => resetSelection(table)}
      />
    </ListToolbar>
  );
};

const BulkBar = (props: {
  table: DataTableInstance<SeatRow>;
  organizationId: string;
}) => {
  const { table, organizationId } = props;
  const [assignSeats, setAssignSeats] = useState<SeatRow[]>([]);
  const [assignOpen, setAssignOpen] = useState(false);

  const kind = currentSelectionKind(table);
  const seats = table.getSelectedRowModel().rows.map((row) => row.original);
  const clear = () => table.resetRowSelection();

  return (
    <>
      {kind && seats.length > 0 ? (
        <div
          className={cn(
            "flex items-center justify-between gap-4 border-b px-4 py-2",
            kind === "unassigned" ? "bg-primary/8" : "bg-destructive/8",
          )}
        >
          <span className="text-sm font-medium">{seats.length} selected</span>
          <div className="flex items-center gap-2">
            {kind === "unassigned" ? (
              <Button
                size="sm"
                className="rounded-lg"
                onClick={() => {
                  setAssignSeats(seats);
                  setAssignOpen(true);
                }}
              >
                Assign {pluralizeSeats(seats.length)}
              </Button>
            ) : null}
            {kind === "unassigned" ? (
              <DeleteSeats
                organizationId={organizationId}
                seats={seats}
                onDeleted={clear}
              />
            ) : (
              <RevokeSeats
                organizationId={organizationId}
                seats={seats}
                onRevoked={clear}
              />
            )}
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5 rounded-lg"
              onClick={clear}
            >
              <X className="size-4" />
              Clear
            </Button>
          </div>
        </div>
      ) : null}
      <AssignSeatDialog
        seats={assignSeats}
        open={assignOpen}
        onOpenChange={setAssignOpen}
        onAssigned={clear}
      />
    </>
  );
};

export function SeatsTable(props: { data: SeatRow[]; organizationId: string }) {
  const { data, organizationId } = props;

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      enableRowSelection={(row) => canSelect(row, null)}
      initialSorting={[
        { id: "kind", desc: false },
        { id: "course", desc: false },
        { id: "learner", desc: false },
      ]}
      initialColumnVisibility={{ kind: false }}
      rowClassName="h-[52px] hover:bg-muted-foreground/6 data-[state=selected]:bg-primary/6"
      tableClassName={`${ADMIN_TABLE} max-md:[&_th:last-child]:w-[88px]!`}
      emptyState="No seats yet."
      countLabel="seats"
      toolbar={(table) => <Toolbar table={table} data={data} />}
      banner={(table) => (
        <BulkBar table={table} organizationId={organizationId} />
      )}
    />
  );
}
