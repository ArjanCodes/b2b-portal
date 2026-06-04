"use client";

import { twoFactorVerifyAction } from "@/features/account/actions";
import { Button } from "@/components/ui/button";
import { CopyToClipboardButton } from "@/components/ui/copy-to-clipboard";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { QRCodeViewer } from "@/components/ui/qr-code";
import { twoFactorVerifySchema } from "@/features/account/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { VerifyTwoFactorAuthForm } from "@/features/account/components/verify-two-factor-auth-form";

type Props = {
  totpUri?: string;
};

export const TwoFactorAuthModal = (props: Props) => {
  const { totpUri } = props;
  const router = useRouter();
  const [open, setOpen] = useState(true);

  const form = useForm<z.infer<typeof twoFactorVerifySchema>>({
    resolver: zodResolver(twoFactorVerifySchema),
    defaultValues: {
      code: "",
    },
  });

  const { executeAsync, isExecuting } = useAction(twoFactorVerifyAction, {
    onSuccess: () => {
      setOpen(false);
      router.back();
      toast.success("Two factor authentication enabled");
    },
    onError: ({ error }) => {
      form.setError("code", {
        type: "manual",
        message: error.serverError || "Failed to verify",
      });
    },
  });

  const handleOpenChange = () => {
    setOpen(false);
    router.back();
  };

  return (
    <Dialog defaultOpen={true} open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Two Factor Authentication Set Up</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm">
              <span className="font-bold">1. </span>
              Download your preferred authenticator app to your phone (any will
              work). If you don&apos;t have a preferred app, we recommend using{" "}
              <Link
                href="https://support.google.com/accounts/answer/1066447?sjid=15411179999775823337-EU"
                className="text-primary"
                prefetch={false}
                target="_blank"
              >
                Google Authenticator
              </Link>
              .
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-sm">
              <span className="font-bold">2. </span>
              Use your app to scan the QR code below.
            </p>
            <div className="flex justify-center">
              <QRCodeViewer url={totpUri ?? ""} />
            </div>
            <p className="text-center text-sm">
              Copy the url below if you are unable to scan the QR code.
            </p>
            <div className="flex gap-2">
              <Input type="password" value={totpUri} readOnly />
              <CopyToClipboardButton
                title="Copy TOTP URI"
                value={totpUri ?? ""}
              />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm">
              <span className="font-bold">3. </span>
              Enter the 6-digit code provided by your app and then verify.
            </p>
            <VerifyTwoFactorAuthForm form={form} executeAsync={executeAsync} />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            form="verify-2fa"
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
