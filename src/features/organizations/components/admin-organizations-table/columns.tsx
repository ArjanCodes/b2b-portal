import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ellipsis } from "@/lib/helpers/string";
import { CaretSortIcon } from "@radix-ui/react-icons";
import { ColumnDef } from "@tanstack/react-table";
import { TableOrganization } from "./data-table";
import { DeleteOrganization } from "./delete";

export const columns: ColumnDef<TableOrganization>[] = [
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
    accessorKey: "adminEmail",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Admin email
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => (
      <div className="lowercase">{row.getValue("adminEmail")}</div>
    ),
  },

  {
    accessorKey: "createdAt",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Created at
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const createdAt = row.original.createdAt;

      if (!createdAt) {
        return <div>N/A</div>;
      }

      return (
        <div className="lowercase">
          {new Date(createdAt).toLocaleString("en-GB", {
            timeZone: "Europe/Amsterdam",
          })}
        </div>
      );
    },
  },
  {
    accessorKey: "lastActive",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Last logged in
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const lastActive = row.original.lastActive;

      if (!lastActive) {
        return <div>N/A</div>;
      }

      return (
        <div>
          {new Date(lastActive).toLocaleString("en-GB", {
            timeZone: "Europe/Amsterdam",
          })}
        </div>
      );
    },
  },
  {
    accessorKey: "usersCount",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Number of users
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <div className="text-center">{row.getValue("usersCount")}</div>;
    },
  },
  {
    accessorKey: "seatsCount",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Number of seats
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return <div className="text-center">{row.getValue("seatsCount")}</div>;
    },
  },
  {
    accessorKey: "status",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Status
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      return (
        <div>
          <Badge
            variant={
              row.getValue("status") === "active" ? "outline" : "default"
            }
            className="capitalize"
          >
            {row.getValue("status")}
          </Badge>
        </div>
      );
    },
  },
  {
    accessorKey: "notes",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Notes
          <CaretSortIcon className="ml-2 size-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const notes = row.original.notes;

      if (!notes) {
        return <div>N/A</div>;
      }

      return (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div>{ellipsis(notes, 100)}</div>
            </TooltipTrigger>
            <TooltipContent>
              <p className="w-96">{notes}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    },
  },
  {
    accessorKey: "actions",
    header: () => <div className="w-20 text-right">Actions</div>,
    cell: ({ row }) => {
      const original = row.original as TableOrganization;

      return (
        <div
          className="flex justify-end gap-2"
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          {!original.hasSysAdminUsers ? (
            <DeleteOrganization organizationId={original.id} />
          ) : null}
        </div>
      );
    },
  },
];
