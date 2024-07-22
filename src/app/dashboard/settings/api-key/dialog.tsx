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

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCopyToClipboard } from "@/hooks/copyToClipboard";
import { CheckIcon, CopyIcon } from "lucide-react";

type Props = {
  open: boolean;
  apiKey: string;
  handleClose: () => void;
};

const ApiCredentialsDialog = (props: Props) => {
  const { open, apiKey, handleClose } = props;

  const { isCopied, copyToClipboard } = useCopyToClipboard();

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
        <div className="space-y-4">
          <div className="flex items-end gap-2">
            <div className="w-full">
              <Label>Your API Key</Label>
              <Input name="clientId" disabled value={apiKey} type="password" />
            </div>
            <Button
              size="icon"
              variant="outline"
              onClick={() => {
                copyToClipboard(apiKey ?? "");
              }}
            >
              {isCopied ? (
                <CheckIcon className="size-4" />
              ) : (
                <CopyIcon className="size-4" />
              )}
              <span className="sr-only">Copy</span>
            </Button>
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
