"use client";

import { useMemo } from "react";
import { ADMIN_TABLE } from "@/components/admin/list-rows";
import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import type { toLearnerTableRows } from "@/features/learners/core";
import { learnerColumns } from "./columns";
import { CourseCombobox } from "./course-combobox";

export type TableLearner = ReturnType<typeof toLearnerTableRows>[number];

export function Learners(props: {
  data: TableLearner[];
  organizationName: string;
}) {
  const { data, organizationName } = props;
  const columns = useMemo(
    () => learnerColumns(organizationName),
    [organizationName],
  );

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      initialSorting={[{ id: "name", desc: false }]}
      initialColumnVisibility={{ email: false }}
      rowClassName="h-[52px] hover:bg-muted-foreground/6"
      emptyState="No learners yet."
      countLabel="learners"
      tableClassName={ADMIN_TABLE}
      toolbar={(table) => (
        <div className="flex flex-wrap items-center gap-2">
          <DataTableSearch
            table={table}
            placeholder="Search name or email"
            className="w-full sm:w-[260px]"
          />
          <CourseCombobox table={table} />
        </div>
      )}
    />
  );
}
