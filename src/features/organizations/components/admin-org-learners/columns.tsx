import { InitialsAvatar } from "@/components/admin/initials-avatar";
import type { DataTableColumnDef } from "@/components/ui/data-table";
import { SortHeader } from "@/components/ui/sort-header";
import {
  type CourseFilter,
  matchesCourseFilter,
} from "@/features/learners/course-filter";
import { formatDateShort } from "@/lib/helpers/date";
import { DeleteLearner } from "./delete";
import type { TableLearner } from "./table";

export const learnerColumns = (
  organizationName: string,
): DataTableColumnDef<TableLearner>[] => [
  {
    accessorKey: "name",
    meta: { width: "40%" },
    header: ({ column }) => <SortHeader column={column} label="Learner" />,
    cell: ({ row }) => (
      <div className="flex min-w-0 items-center gap-3 pl-2">
        <InitialsAvatar name={row.original.name} />
        <div className="grid min-w-0">
          <span className="truncate text-sm font-semibold">
            {row.original.name}
          </span>
          <span className="truncate text-meta text-muted-foreground">
            {row.original.email}
          </span>
        </div>
      </div>
    ),
  },
  {
    accessorKey: "email",
  },
  {
    accessorKey: "courses",
    meta: { width: "auto" },
    enableSorting: false,
    header: () => (
      <span className="text-xs font-semibold tracking-[0.01em] text-muted-foreground">
        Courses
      </span>
    ),
    cell: ({ row }) =>
      row.original.courses.length > 0 ? (
        <span className="block truncate text-meta text-secondary-foreground">
          {row.original.courses.join(" · ")}
        </span>
      ) : (
        <span className="text-meta text-muted-foreground italic">
          No seat yet
        </span>
      ),
    filterFn: (row, _columnId, filter: CourseFilter) =>
      matchesCourseFilter(row.original.courses, filter),
  },
  {
    accessorKey: "createdAt",
    size: 140,
    header: ({ column }) => <SortHeader column={column} label="Added" />,
    cell: ({ row }) => (
      <span className="text-meta whitespace-nowrap text-muted-foreground">
        {formatDateShort(row.original.createdAt)}
      </span>
    ),
  },
  {
    id: "actions",
    size: 120,
    enableSorting: false,
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <div className="flex justify-end">
        <DeleteLearner
          name={row.original.name}
          email={row.original.email}
          organizationName={organizationName}
        />
      </div>
    ),
  },
];
