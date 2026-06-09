"use client";

import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { config } from "@/config";

import { unassignSeatAction } from "@/features/seats/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import type { Seat } from "./table";

type Props = {
  seat: Seat;
};

export const UnassignSeat = (props: Props) => {
  const { seat } = props;

  const params = useParams();

  // Reading the wall clock to decide whether the grace period has elapsed is an
  // intentional render-time check.
  const gracePeriodEnded =
    seat.assignedAt.getTime() + config.seats.gracePeriodHours * 60 * 60 * 1000 <
    // eslint-disable-next-line react-hooks/purity
    Date.now();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    unassignSeatAction,
    {
      successMessage: "Seat unassigned successfully",
      errorMessage: "Failed to unassign seat",
    },
  );

  if (gracePeriodEnded) {
    return null;
  }

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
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
