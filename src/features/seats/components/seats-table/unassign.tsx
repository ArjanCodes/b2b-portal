"use client";

import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { useAction } from "next-safe-action/hooks";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { unassignSeatAction } from "@/features/seats/actions";
import { config } from "@/config";
import { Seat } from "./table";

type Props = {
  seat: Seat;
};

export const UnassignSeat = (props: Props) => {
  const { seat } = props;

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const params = useParams();

  const gracePeriodEnded =
    seat.assignedAt.getTime() + config.seats.gracePeriodHours * 60 * 60 * 1000 <
    Date.now();

  const { executeAsync, isExecuting } = useAction(unassignSeatAction, {
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to unassign seat");
    },
    onSuccess: () => {
      toast.success("Seat unassigned successfully");
      setIsDialogOpen(false);
    },
  });

  if (gracePeriodEnded) {
    return null;
  }

  return (
    <ConfirmActionDialog
      open={isDialogOpen}
      onOpenChange={setIsDialogOpen}
      title="Are you absolutely sure?"
      description={
        <>
          This action cannot be undone. This will unassign the seat from{" "}
          <span className="font-semibold text-primary">{seat.name}</span> and
          remove their access to the course.
        </>
      }
      confirmLabel="Continue"
      confirmVariant="default"
      isExecuting={isExecuting}
      onConfirm={() =>
        executeAsync({
          seatId: seat.id,
          courseId: params.courseId as string,
        })
      }
      trigger={
        <Button variant="outline" size="sm">
          Unassign seat
        </Button>
      }
    />
  );
};
