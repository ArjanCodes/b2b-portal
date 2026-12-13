"use client";

import type { Role } from "@prisma/client";
import { DataTable, DataTableSearch } from "@/components/ui/data-table";
import { adminColumns, memberColumns } from "./columns";

export type TableMember = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "invited" | "expired";
};

export function MemberTable({
  data,
  canManage = false,
}: {
  data: TableMember[];
  canManage?: boolean;
}) {
  const showActions =
    canManage && data.some((member) => member.status !== "active");

  return (
    <DataTable
      columns={showActions ? adminColumns : memberColumns}
      data={data}
      rowClassName="h-12"
      emptyState="You haven't assigned any seats yet."
      toolbar={(table) => (
        <DataTableSearch
          table={table}
          label="Filter members"
          placeholder="Filter by name, email, or status..."
        />
      )}
    />
  );
}
