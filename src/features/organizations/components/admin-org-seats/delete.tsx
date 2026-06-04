"use client";

import { deleteSeatsAction } from "@/features/seats/actions";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { useConfirmAction } from "@/hooks/use-confirm-action";
import { Trash2Icon } from "lucide-react";

type Props = {
  organizationId: string;
  seats: { id: string; courseId: string }[];
  onSettled?: () => void;
};

export const DeleteSeats = (props: Props) => {
  const { organizationId, seats } = props;

  const { open, setOpen, executeAsync, isExecuting } = useConfirmAction(
    deleteSeatsAction,
    {
      successMessage: "Seats deleted successfully",
      errorMessage: "An error occurred while deleting seats",
      onSettled: props.onSettled,
    },
  );

  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={setOpen}
      title="Delete seats"
      description="Are you sure you want to delete these seats? If the seats are assigned, their Kajabi access will be revoked. This action is irreversible."
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ organizationId, seats })}
      trigger={
        <Button variant="destructive">
          <Trash2Icon className="mr-2 size-4" />
          Delete
        </Button>
      }
    />
  );
};
