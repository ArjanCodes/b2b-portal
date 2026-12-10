"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFormState } from "react-hook-form";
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
import { changeEmailAction } from "@/features/account/actions";
import { ChangeEmailForm } from "@/features/account/components/change-email-form";
import { changeEmailSchema } from "@/features/account/schema";
import { useActionForm } from "@/hooks/use-action-form";

type Props = {
  email: string;
  tfaEnabled: boolean;
};

export const ChangeEmailModal = (props: Props) => {
  const { email, tfaEnabled } = props;
  const router = useRouter();
  const [open, setOpen] = useState(true);

  const { form, onSubmit, isExecuting } = useActionForm(
    changeEmailSchema,
    changeEmailAction,
    {
      defaultValues: { email, password: "", code: "" },
      toastOnError: false,
      onSuccess: () => {
        setOpen(false);
        router.replace("/dashboard/profile");
      },
      onError: ({ serverError, form }) =>
        form.setError("code", {
          type: "manual",
          message: serverError || "Failed to change",
        }),
    },
  );

  const handleOpenChange = async () => {
    setOpen(false);
    router.replace("/dashboard/profile");
  };

  const { isDirty, isValid } = useFormState({ control: form.control });
  return (
    <Dialog defaultOpen={true} open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change Email</DialogTitle>
          <DialogDescription>
            Enter your new email address and
            <span>{tfaEnabled ? " two-factor code " : " password "}</span>
            to change your email.
          </DialogDescription>
        </DialogHeader>
        <div>
          <ChangeEmailForm
            form={form}
            tfaEnabled={tfaEnabled}
            onSubmit={onSubmit}
          />
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            form="change-email-form"
            type="submit"
            disabled={isExecuting || !isDirty || !isValid}
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
