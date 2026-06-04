"use client";

import { sendPasswordResetAction } from "@/features/organizations/actions/admin";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Loader2Icon, Send } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Props = {
  organizationId: string;
  adminEmail: string;
};

export const SendInviteToAdmin = (props: Props) => {
  const { organizationId, adminEmail } = props;
  const [isOpen, setIsOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(sendPasswordResetAction, {
    onSuccess: () => {
      toast.success(`Invite sent to ${adminEmail}`);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError ||
          `An error occurred sending the invite to ${adminEmail}`,
      );
    },
    onSettled: () => {
      setIsOpen(false);
    },
  });

  async function handleClickSendInvite() {
    await executeAsync({
      users: [{ organizationId, adminEmail }],
    });
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button size="icon" variant="outline">
          <Send className="size-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="sm:max-w-[425px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Send invite to admin</AlertDialogTitle>
          <AlertDialogDescription>
            You will be sending an invite to the admin of this organization.
            Make sure you have the correct email address:{" "}
            <span className="font-medium text-primary">{adminEmail}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Button variant="ghost">Cancel</Button>
          </AlertDialogCancel>
          <Button onClick={handleClickSendInvite} disabled={isExecuting}>
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Confirm
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
