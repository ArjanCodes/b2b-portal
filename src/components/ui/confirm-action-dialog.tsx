"use client";

import { Loader2Icon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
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
import { Button, type ButtonProps } from "@/components/ui/button";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  onConfirm: () => void;
  isExecuting?: boolean;
  confirmLabel?: string;
  confirmVariant?: ButtonProps["variant"];
  confirmDisabled?: boolean;
  trigger?: ReactNode;
  stopPropagation?: boolean;
};

export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  isExecuting = false,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  confirmDisabled = false,
  trigger,
  stopPropagation = false,
}: Props) {
  const stop = stopPropagation
    ? (event: MouseEvent) => event.stopPropagation()
    : undefined;

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {trigger ? (
        <AlertDialogTrigger asChild onClick={stop}>
          {trigger}
        </AlertDialogTrigger>
      ) : null}
      <AlertDialogContent className="sm:max-w-[440px]" onClick={stop}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isExecuting} onClick={stop}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant={confirmVariant}
            disabled={isExecuting || confirmDisabled}
            onClick={(event) => {
              stop?.(event);
              onConfirm();
            }}
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
