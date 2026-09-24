"use client";

import type { OrganizationStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { columns } from "./columns";
import { DataTableFacetedFilter } from "./filter";

export type TableOrganization = {
  id: string;
  name: string;
  status: OrganizationStatus;
  createdAt?: Date | null;
  lastActive?: Date | null;
  adminEmail: string;
  usersCount: number;
  seatsCount: number;
  hasSysAdminUsers: boolean;
  notes?: string;
};

export function OrganizationsDataTable({
  data,
}: {
  data: TableOrganization[];
}) {
  const router = useRouter();

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(row) => row.id}
      initialSorting={[
        { id: "status", desc: true },
        { id: "lastActive", desc: true },
        { id: "name", desc: false },
      ]}
      rowClassName="h-12"
      emptyState="No organizations found for this filter."
      onRowClick={(organization) =>
        router.push(`/admin/organizations/${organization.id}`)
      }
      toolbar={(table) => (
        <div className="flex items-center gap-2">
          <DataTableSearch
            table={table}
            placeholder="Filter by name, admin email..."
          />
          {table.getColumn("status") && (
            <DataTableFacetedFilter
              column={table.getColumn("status")}
              title="Status"
              options={[
                { label: "Active", value: "ACTIVE" },
                { label: "Pending", value: "PENDING" },
                { label: "Disabled", value: "DISABLED" },
              ]}
            />
          )}
        </div>
      )}
    />
  );
}
