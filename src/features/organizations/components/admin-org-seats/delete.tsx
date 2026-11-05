"use client";

import { Trash2 } from "lucide-react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { deleteSeatsAction } from "@/features/seats/actions";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { pluralizeSeats } from "./selection";
import type { SeatRow } from "./table";

export const DeleteSeat = (props: { seat: SeatRow }) => {
  const { seat } = props;
  const { organizationId } = useParams<{ organizationId: string }>();

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteSeatsAction,
    { errorMessage: "An error occurred while deleting the seat" },
  );

  const remove = async () => {
    const result = await executeAsync({
      organizationId,
      seats: [{ id: seat.id, courseId: seat.courseId }],
    });
    if (result?.data) toast.success("Seat deleted");
  };

  return (
    <>
      <RowAction
        icon={Trash2}
        label="Delete"
        ariaLabel={`Delete seat for ${seat.courseName}`}
        danger
        onClick={() => setOpen(true)}
      />
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Delete seat"
        description={`Delete this empty ${seat.courseName} seat? It is removed from this organization. This cannot be undone.`}
        confirmLabel="Delete"
        isExecuting={isExecuting}
        onConfirm={remove}
      />
    </>
  );
};

export const DeleteSeats = (props: {
  organizationId: string;
  seats: Pick<SeatRow, "id" | "courseId">[];
  onDeleted: () => void;
}) => {
  const { organizationId, seats, onDeleted } = props;
  const count = seats.length;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteSeatsAction,
    { errorMessage: "An error occurred while deleting the seats" },
  );

  const remove = async () => {
    const result = await executeAsync({
      organizationId,
      seats: seats.map(({ id, courseId }) => ({ id, courseId })),
    });

    if (result?.data) {
      toast.success(count === 1 ? "Seat deleted" : `${count} seats deleted`);
      onDeleted();
    }
  };

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title={`Delete ${pluralizeSeats(count)}`}
      description={
        count === 1
          ? "Delete 1 empty seat? It is removed from this organization. This cannot be undone."
          : `Delete ${count} empty seats? They are removed from this organization. This cannot be undone.`
      }
      confirmLabel="Delete"
      isExecuting={isExecuting}
      onConfirm={remove}
      trigger={
        <Button size="sm" variant="danger" className="rounded-lg">
          Delete {pluralizeSeats(count)}
        </Button>
      }
    />
  );
};
