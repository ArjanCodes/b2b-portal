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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DotsHorizontalIcon } from "@radix-ui/react-icons";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { unassignSeatAction } from "./action";
import { Seat } from "./table";

type Props = {
  seat: Seat;
};

export const UnassignSeat = (props: Props) => {
  const { seat } = props;

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const params = useParams();

  const gracePeriodEnded =
    seat.assignedAt.getTime() + 24 * 60 * 60 * 1000 < Date.now();

  const { executeAsync, isExecuting } = useAction(unassignSeatAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to unassign seat",
      );
    },
    onSuccess: () => {
      toast.success("Seat unassigned successfully");
      setIsDialogOpen(false);
    },
  });

  const handleClickUnassignSeat = async () => {
    await executeAsync({
      seatId: seat.id,
      productId: params.productId as string,
    });
  };

  return (
    <AlertDialog open={isDialogOpen}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="size-8 p-0">
            <span className="sr-only">Open menu</span>
            <DotsHorizontalIcon className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Actions</DropdownMenuLabel>
          <DropdownMenuItem
            disabled={gracePeriodEnded}
            onClick={() => setIsDialogOpen(true)}
          >
            Unassign seat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will unassign the seat from{" "}
            {seat.name} and remove their access to the course.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleClickUnassignSeat}
            disabled={isExecuting || gracePeriodEnded}
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
