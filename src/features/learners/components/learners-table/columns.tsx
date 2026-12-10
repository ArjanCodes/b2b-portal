import { Badge } from "@/components/ui/badge";
import type { DataTableColumnDef } from "@/components/ui/data-table";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { SortHeader } from "@/components/ui/sort-header";
import { DeleteLearner } from "./delete";
import type { Learner } from "./table";

const DESKTOP_ONLY = { className: "hidden md:table-cell" };

export const columns: DataTableColumnDef<Learner>[] = [
  {
    accessorKey: "name",
    meta: { className: "max-md:w-full" },
    header: ({ column }) => <SortHeader column={column} label="Name" />,
    cell: ({ row }) => {
      const { name, email, courses } = row.original;

      return (
        <div className="min-w-0">
          <div className="capitalize">{name}</div>
          <div className="mt-0.5 break-all text-muted-foreground text-xs lowercase md:hidden">
            {email}
          </div>
          {courses.length > 0 ? (
            <div className="mt-0.5 text-muted-foreground text-xs md:hidden">
              {courses.join(", ")}
            </div>
          ) : null}
        </div>
      );
    },
  },
  {
    accessorKey: "email",
    meta: DESKTOP_ONLY,
    header: ({ column }) => <SortHeader column={column} label="Email" />,
    cell: ({ row }) => <div className="lowercase">{row.getValue("email")}</div>,
  },
  {
    accessorKey: "courses",
    meta: DESKTOP_ONLY,
    header: ({ column }) => (
      <SortHeader column={column} label="Assigned courses" />
    ),
    cell: ({ row }) => {
      const courses = row.getValue("courses") as string[];

      if (courses.length === 0) {
        return null;
      }

      const visibleBadge = courses[0];
      const remainingCount = courses.length - 1;

      return (
        <div>
          <Badge variant="secondary" className="mr-2 font-normal">
            {visibleBadge}
          </Badge>

          {courses.length > 1 ? (
            <HoverCard openDelay={200} closeDelay={100}>
              <HoverCardTrigger className="relative z-10 cursor-pointer text-xs text-muted-foreground transition-colors hover:text-foreground">
                +{remainingCount} more
              </HoverCardTrigger>
              <HoverCardContent className="w-80 p-4" side="top" align="start">
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold">Assigned courses</h4>
                  <div className="flex flex-wrap gap-2">
                    {courses.map((badge) => (
                      <Badge
                        key={badge}
                        variant="secondary"
                        className="font-normal"
                      >
                        {badge}
                      </Badge>
                    ))}
                  </div>
                </div>
              </HoverCardContent>
            </HoverCard>
          ) : null}
        </div>
      );
    },
  },
  {
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    enableHiding: false,
    cell: ({ row }) => {
      const learner = row.original;

      if (learner.courses.length > 0) {
        return null;
      }

      return (
        <div className="relative z-10 flex items-center justify-end">
          <DeleteLearner learner={learner} />
        </div>
      );
    },
  },
];
