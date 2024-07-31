"use client";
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
        </div>
        <AlertDialogFooter>
          <Button variant="default" asChild>
            <AlertDialogAction onClick={handleClose}>Close</AlertDialogAction>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ApiCredentialsDialog;
