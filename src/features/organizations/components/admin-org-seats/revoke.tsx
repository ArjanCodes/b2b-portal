"use client";

import { UserX } from "lucide-react";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { revokeSeatAction, revokeSeatsAction } from "@/features/seats/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { pluralizeSeats } from "./selection";
import type { SeatRow } from "./table";

export const RevokeSeat = (props: { seat: SeatRow }) => {
  const { seat } = props;
  const learnerName = seat.learner?.name ?? "this learner";

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    revokeSeatAction,
    { errorMessage: "An error occurred while revoking the seat" },
  );

  const revoke = async () => {
    const result = await executeAsync({ seatId: seat.id });
    if (result?.data) toast.success("Seat revoked");
  };

  return (
    <>
      <RowAction
        icon={UserX}
        label="Revoke"
        ariaLabel={`Revoke seat of ${learnerName}`}
        danger
        onClick={() => setOpen(true)}
      />
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Revoke seat"
        description={`Revoke access to ${seat.courseName} for ${learnerName}? The seat becomes unassigned and can be given to someone else.`}
        confirmLabel="Revoke"
        isExecuting={isExecuting}
        onConfirm={revoke}
      />
    </>
  );
};

export const RevokeSeats = (props: {
  organizationId: string;
  seats: Pick<SeatRow, "id" | "courseId">[];
  onRevoked: () => void;
}) => {
  const { organizationId, seats, onRevoked } = props;
  const count = seats.length;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    revokeSeatsAction,
    { errorMessage: "An error occurred while revoking the seats" },
  );

  const revoke = async () => {
    const result = await executeAsync({
      organizationId,
      seats: seats.map(({ id, courseId }) => ({ id, courseId })),
    });

    if (result?.data) {
      toast.success(`${pluralizeSeats(count)} revoked`);
      onRevoked();
    }
  };

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title={`Revoke ${pluralizeSeats(count)}`}
      description={
        count === 1
          ? "Revoke access for 1 learner? The seat becomes unassigned."
          : `Revoke access for ${count} learners? The seats become unassigned.`
      }
      confirmLabel="Revoke"
      isExecuting={isExecuting}
      onConfirm={revoke}
      trigger={
        <Button
          size="sm"
          className="rounded-lg bg-destructive text-white hover:bg-destructive/90"
        >
          Revoke {pluralizeSeats(count)}
        </Button>
      }
    />
  );
};
