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
  AlertDialogTrigger,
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
import { useAction } from "next-safe-action/hooks";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { unassignSeatAction } from "./action";
import { Seat } from "./table";

type Props = {
  seat: Seat;
};

export const UnassignSeat = (props: Props) => {
  const { seat } = props;

  const pathname = usePathname();
  const productId = pathname.split("/")[3];

  const gracePeriodEnded =
    seat.assignedAt.getTime() + 24 * 60 * 60 * 1000 < Date.now();

  const { execute, isExecuting, hasErrored } = useAction(unassignSeatAction);

  const handleClickUnassignSeat = () => {
    execute({ seatId: seat.id, productId });

    if (!hasErrored) {
      toast.success("Seat unassigned successfully");
    } else {
      toast.error("Failed to unassign seat");
    }
  };

  return (
    <AlertDialog>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="size-8 p-0">
            <span className="sr-only">Open menu</span>
            <DotsHorizontalIcon className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Actions</DropdownMenuLabel>
          <DropdownMenuItem disabled={gracePeriodEnded} asChild>
            <AlertDialogTrigger className="w-full">
              Unassign seat
            </AlertDialogTrigger>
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
            Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
