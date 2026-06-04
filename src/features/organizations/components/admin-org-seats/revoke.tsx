"use client";

import { revokeSeatAction } from "@/features/seats/actions";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/ui/confirm-action-dialog";
import { UserMinus2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  seatId: string;
  courseName: string;
};

export const RevokeSeat = (props: Props) => {
  const { seatId, courseName } = props;

  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(revokeSeatAction, {
    onSuccess: () => {
      toast.success("Seat revoked successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError || "An error occurred while revoking the seat",
      );
    },
  });

  return (
    <ConfirmActionDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      title="Revoke seat"
      description={
        <>
          Are you sure you want to revoke access to{" "}
          <strong>{courseName}</strong>? The learner will lose access and the
          seat will become available for reassignment.
        </>
      }
      isExecuting={isExecuting}
      onConfirm={() => executeAsync({ seatId })}
      trigger={
        <Button size="icon" variant="outline" title={`Revoke ${courseName}`}>
          <UserMinus2Icon className="size-4" />
        </Button>
      }
    />
  );
};
