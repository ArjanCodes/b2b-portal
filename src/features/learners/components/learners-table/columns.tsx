import { CaretSortIcon } from "@radix-ui/react-icons";
import type { ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { DeleteLearner } from "./delete";
import type { Learner } from "./table";

export const columns: ColumnDef<Learner>[] = [
  {
    accessorKey: "name",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Name
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="ml-4 capitalize">{row.getValue("name")}</div>
    ),
  },
  {
    accessorKey: "email",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Email
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => <div className="lowercase">{row.getValue("email")}</div>,
  },
  {
    accessorKey: "courses",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Assigned Courses
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const courses = row.getValue("courses") as string[];

      if (courses.length === 0) {
        return null;
      }

      const visibleBadge = courses[0];
      const remainingCount = courses.length - 1;

      return (
        <div>
          <Badge variant="secondary" className="mr-2 px-2 font-medium">
            {visibleBadge}
          </Badge>

          {courses.length > 1 ? (
            <HoverCard openDelay={200} closeDelay={100}>
              <HoverCardTrigger className="cursor-pointer text-xs text-muted-foreground transition-colors hover:text-foreground">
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
                        className="px-2 font-medium"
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
    enableHiding: false,
    cell: ({ row }) => {
      const learner = row.original;

      if (learner.courses.length > 0) {
        return null;
      }

      return (
        <div className="flex items-center justify-end">
          <DeleteLearner learner={learner} />
        </div>
      );
    },
  },
];
