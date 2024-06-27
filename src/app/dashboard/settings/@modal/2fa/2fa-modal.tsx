"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QRCodeViewer } from "@/components/ui/qr-code";
import { SubmitButton } from "@/components/ui/submit-button";
import { useCopyToClipboard } from "@/hooks/copyToClipboard";
import { CheckIcon, CopyIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { twoFactorVerifyAction } from "./action";

type Props = {
  totpUri?: string;
};

export const TFAModal = (props: Props) => {
  const { totpUri } = props;
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const { isCopied, copyToClipboard } = useCopyToClipboard();

  const handleOpenChange = () => {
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
                className="text-blue-600"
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
            <p className="text-sm text-center">
              Copy the url below if you are unable to scan the QR code.
            </p>
            <div className="flex gap-2">
              <Input type="password" value={totpUri} readOnly />
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  copyToClipboard(totpUri ?? "");
                }}
              >
                {isCopied ? (
                  <CheckIcon className="w-4 h-4" />
                ) : (
                  <CopyIcon className="w-4 h-4" />
                )}
                <span className="sr-only">Copy</span>
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm">
              <span className="font-bold">3. </span>
              Enter the 6-digit code provided by your app and then verify.
            </p>
            <form
              id="verify-2fa"
              action={async (formData) => {
                const res = await twoFactorVerifyAction(formData);
                if (res?.data?.error) {
                  return toast.error(res.data.error);
                }

                setOpen(false);
              }}
            >
              <div className="space-y-2">
                <Label htmlFor="code">Enter Code</Label>
                <Input id="code" placeholder="Enter Code" name="code" />
              </div>
            </form>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <DialogClose>
            <SubmitButton form="verify-2fa">Verify Code</SubmitButton>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
