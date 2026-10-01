"use client";

import { useRouter } from "next/navigation";
import {
  DataTable,
  DataTableSearch,
  DataTableViewOptions,
} from "@/components/ui/data-table";
import { columns } from "./columns";

export type Learner = {
  id: string;
  name: string;
  email: string;
  courses: string[];
};

export function LearnersTable({ data }: { data: Learner[] }) {
  const router = useRouter();

  return (
    <DataTable
      columns={columns}
      data={data}
      initialSorting={[{ id: "name", desc: false }]}
      initialColumnVisibility={{
        select: true,
        name: true,
        email: true,
        assignedAt: true,
      }}
      variant="flat"
      rowClassName="h-12"
      emptyState="No learners to display."
      onRowClick={(learner) => router.push(`/dashboard/learners/${learner.id}`)}
      toolbar={(table) => (
        <div className="flex items-center">
          {data.length ? (
            <DataTableSearch
              table={table}
              placeholder="Filter by name or email..."
            />
          ) : null}
          <DataTableViewOptions table={table} />
        </div>
      )}
    />
  );
}
