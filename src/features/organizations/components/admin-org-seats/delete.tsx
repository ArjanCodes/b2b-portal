"use client";

import { deleteSeatsAction } from "@/features/seats/actions";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  organizationId: string;
  seats: { id: string; courseId: string }[];
  onSettled?: () => void;
};

export const DeleteSeats = (props: Props) => {
  const { organizationId, seats } = props;
  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(deleteSeatsAction, {
    onSuccess: () => {
      toast.success("Seats deleted successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError || "An error occurred while deleting seats",
      );
    },
    onSettled: props.onSettled,
  });

  return (
    <ConfirmActionDialog
      open={isOpen}
      onOpenChange={setIsOpen}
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
