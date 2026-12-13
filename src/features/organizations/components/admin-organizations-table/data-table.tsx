"use client";

import { ADMIN_TABLE } from "@/components/admin/list-rows";
import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import type { toOrganizationDirectoryRow } from "@/features/organizations/core";
import { columns } from "./columns";
import { DataTableFacetedFilter } from "./filter";

export type TableOrganization = ReturnType<typeof toOrganizationDirectoryRow>;

export function OrganizationsDataTable({
  data,
}: {
  data: TableOrganization[];
}) {
  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      getRowHref={(organization) => `/admin/organizations/${organization.id}`}
      initialSorting={[
        { id: "status", desc: true },
        { id: "lastActive", desc: true },
        { id: "name", desc: false },
      ]}
      rowClassName="h-[52px] hover:bg-muted-foreground/6"
      emptyState="No organizations found for this filter."
      countLabel="organizations"
      tableClassName={ADMIN_TABLE}
      toolbar={(table) => (
        <div className="flex flex-wrap items-center gap-2">
          <DataTableSearch
            table={table}
            label="Filter organizations"
            placeholder="Filter by name or admin email"
            className="w-full sm:w-80"
          />
          {table.getColumn("status") && (
            <DataTableFacetedFilter
              column={table.getColumn("status")}
              title="Status"
              options={[
                { label: "Pending", value: "PENDING" },
                { label: "Active", value: "ACTIVE" },
                { label: "Disabled", value: "DISABLED" },
              ]}
            />
          )}
        </div>
      )}
    />
  );
}
