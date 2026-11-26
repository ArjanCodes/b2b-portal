"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { inviteMemberAction } from "@/features/organizations/actions/members";
import { InviteMemberForm } from "@/features/organizations/components/invite-member-form";
import { inviteMemberSchema } from "@/features/organizations/schema";
import { useActionForm } from "@/hooks/use-action-form";

export const InviteMemberModal = () => {
  const router = useRouter();
  const [open, setOpen] = useState(true);

  const { form, onSubmit, isExecuting } = useActionForm(
    inviteMemberSchema,
    inviteMemberAction,
    {
      defaultValues: { name: "", email: "" },
      successMessage: "Member invited successfully",
      errorMessage: "Failed to invite member",
      onSuccess: () => {
        setOpen(false);
        router.replace("/dashboard/organization/members");
      },
    },
  );

  const handleOpenChange = async () => {
    setOpen(false);
    router.replace("/dashboard/organization/members");
  };

  return (
    <Dialog defaultOpen={true} open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a member</DialogTitle>
          <DialogDescription>
            Enter a name and an email address to invite a new member to your
            organization.
          </DialogDescription>
        </DialogHeader>
        <div>
          <InviteMemberForm form={form} onSubmit={onSubmit} />
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            form="invite-member-form"
            type="submit"
            disabled={
              isExecuting || !form.formState.isDirty || !form.formState.isValid
            }
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
