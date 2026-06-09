"use client";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CopyToClipboardButton } from "@/components/ui/copy-to-clipboard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = {
  open: boolean;
  appId: string;
  apiKey: string;
  handleClose: () => void;
};

const ApiCredentialsDialog = (props: Props) => {
  const { open, appId, apiKey, handleClose } = props;

  const [isTermsAccepted, setIsTermsAccepted] = useState<
    boolean | "indeterminate"
  >(false);

  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Your API key has been generated. </AlertDialogTitle>
          <AlertDialogDescription>
            Please store this key securely. You will not be able to see it
            again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-6">
          <div className="flex items-end gap-2">
            <div className="w-full">
              <Label>App id</Label>
              <Input name="appId" readOnly value={appId} />
            </div>
            <CopyToClipboardButton title="Copy app id" value={appId} />
          </div>
          <div className="flex items-end gap-2">
            <div className="w-full">
              <Label>API Key</Label>
              <Input name="apiKey" disabled value={apiKey} type="password" />
            </div>
            <CopyToClipboardButton title="Copy API key" value={apiKey} />
          </div>
          <div className="flex w-full items-center space-x-2">
            <Checkbox
              id="terms"
              checked={isTermsAccepted}
              onCheckedChange={setIsTermsAccepted}
            />
            <label
              htmlFor="terms"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              I have stored my API key securely
            </label>
          </div>
        </div>

        <AlertDialogFooter className="grid gap-2">
          <Button variant="default" asChild disabled={!isTermsAccepted}>
            <AlertDialogAction onClick={handleClose}>Confirm</AlertDialogAction>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ApiCredentialsDialog;
