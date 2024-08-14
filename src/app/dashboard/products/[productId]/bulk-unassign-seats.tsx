"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Row, Table } from "@tanstack/react-table";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { bulkUnassignSeatsAction } from "./action";
import { Seat } from "./table";

type Props = {
  table: Table<Seat>;
};

export const BulkUnassignSeats = (props: Props) => {
  const { table } = props;

  const rows = table.getFilteredSelectedRowModel().rows as Row<Seat>[];

  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const params = useParams();

  const { executeAsync, isExecuting } = useAction(bulkUnassignSeatsAction, {
    onSuccess: () => {
      toast.success("Seats unassigned successfully.");
    },
    onError: ({ error }) => {
      const message =
        error.fetchError || error.serverError || "Failed to unassign seats.";

      toast.error(message);
    },
    onSettled: () => {
      table.resetRowSelection();
    },
  });

  const handleUnassignSeats = async () => {
    await executeAsync({
      seatIds: rows.map((row) => row.original.id),
      productId: (params.productId as string) || "",
    });

    setIsDialogOpen(false);
  };

  return (
    <div className="my-5 flex h-11 w-full items-center rounded-lg bg-muted-foreground px-4 text-muted">
      <div className="text-sm font-medium">{rows.length} row(s) selected.</div>
      <AlertDialog open={isDialogOpen}>
        <Button
          size="icon"
          variant="ghost"
          className="ml-auto"
          onClick={() => setIsDialogOpen(true)}
        >
          <Trash2Icon className="size-4" />
        </Button>

        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              <div className="grid gap-3">
                <p>This will unassign the selected seats:</p>
                <ul className="list-inside list-disc">
                  {rows.map((row) => (
                    <li key={row.id} className="list-item">
                      {row.original.email}
                    </li>
                  ))}
                </ul>
                <p>You will not be able to undo this action.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setIsDialogOpen(false)}
              disabled={isExecuting}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleUnassignSeats}
              disabled={isExecuting}
            >
              {isExecuting ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : null}
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
