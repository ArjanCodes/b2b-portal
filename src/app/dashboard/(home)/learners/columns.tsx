import { Button } from "@/components/ui/button";
import { CaretSortIcon } from "@radix-ui/react-icons";
import { ColumnDef } from "@tanstack/react-table";
import { Learner } from "./table";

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
  // {
  //   accessorKey: "course",
  //   header: ({ column }) => {
  //     return (
  //       <Button
  //         variant="ghost"
  //         onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
  //       >
  //         Course name
  //         <CaretSortIcon className="ml-2 size-4" />
  //       </Button>
  //     );
  //   },
  //   cell: ({ row }) => {
  //     const course = row.getValue("course") as {
  //       name: string;
  //       id: string;
  //     };

  //     return (
  //       <Link
  //         className="ml-4 capitalize"
  //         href={`/dashboard/courses/${course.id}/seats`}
  //       >
  //         {course.name}
  //       </Link>
  //     );
  //   },
  // },
  // {
  //   accessorKey: "assignedAt",
  //   header: ({ column }) => {
  //     return (
  //       <Button
  //         variant="ghost"
  //         onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
  //       >
  //         Assigned at
  //         <CaretSortIcon className="ml-2 size-4" />
  //       </Button>
  //     );
  //   },
  //   cell: ({ row }) => {
  //     const assignedAt = row.getValue("assignedAt") as Date;

  //     return (
  //       <div>
  //         {assignedAt.toLocaleDateString() +
  //           " " +
  //           assignedAt.toLocaleTimeString()}
  //       </div>
  //     );
  //   },
  // },
];
