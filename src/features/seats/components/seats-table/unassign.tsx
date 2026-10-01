"use client";

import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { unassignSeatAction } from "@/features/seats/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import type { Seat } from "./table";

type Props = {
  seat: Seat;
  courseName: string;
};

export const UnassignSeat = (props: Props) => {
  const { seat, courseName } = props;

  const params = useParams();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    unassignSeatAction,
    {
      successMessage: "Assignment undone",
      errorMessage: "Failed to undo the assignment",
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Undo this assignment?"
      description={
        <>
          <span className="font-semibold text-primary">{seat.name}</span> loses
          access to <span className="font-semibold">{courseName}</span> and the
          seat is free to assign again.
        </>
      }
      confirmLabel="Undo assignment"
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
          Undo
        </Button>
      }
    />
  );
};
