"use client";

import { changeEmailAction } from "@/features/account/actions";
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
import { changeEmailSchema } from "@/features/account/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ChangeEmailForm } from "@/features/account/components/change-email-form";

type Props = {
  email: string;
  tfaEnabled: boolean;
};

export const ChangeEmailModal = (props: Props) => {
  const { email, tfaEnabled } = props;
  const router = useRouter();
  const [open, setOpen] = useState(true);

  const form = useForm<z.infer<typeof changeEmailSchema>>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: {
      email,
      password: "",
      code: "",
    },
  });

  const { executeAsync, isExecuting } = useAction(changeEmailAction, {
    onSuccess: () => {
      setOpen(false);
      router.back();
    },
    onError: ({ error }) => {
      form.setError("code", {
        type: "manual",
        message: error.serverError || "Failed to change",
      });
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
            executeAsync={executeAsync}
          />
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            form="change-email-form"
            type="submit"
            disabled={
              isExecuting || !form.formState.isDirty || !form.formState.isValid
            }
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
