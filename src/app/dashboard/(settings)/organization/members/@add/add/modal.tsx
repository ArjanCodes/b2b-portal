"use client";

import { inviteMemberAction } from "@/features/organizations/actions/members";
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
import { inviteMemberSchema } from "@/features/organizations/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { InviteMemberForm } from "@/features/organizations/components/invite-member-form";

export const InviteMemberModal = () => {
  const router = useRouter();
  const [open, setOpen] = useState(true);

  const form = useForm<z.infer<typeof inviteMemberSchema>>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: {
      name: "",
      email: "",
    },
  });

  const { executeAsync, isExecuting } = useAction(inviteMemberAction, {
    onSuccess: () => {
      toast.success("Member invited successfully");
      setOpen(false);
      router.back();
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to invite member");
    },
  });

  const handleOpenChange = async () => {
    setOpen(false);
    router.back();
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
          <InviteMemberForm form={form} executeAsync={executeAsync} />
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
