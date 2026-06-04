"use client";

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
import { Loader2Icon } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";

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
  /** Rendered as the dialog trigger. Omit when opening the dialog externally. */
  trigger?: ReactNode;
  /**
   * Stops click propagation on the trigger and content. Needed when the dialog
   * lives inside a clickable table row that would otherwise navigate away.
   */
  stopPropagation?: boolean;
};

/**
 * The shared shell for "are you sure?" confirmations: a trigger, a title +
 * description, and a Cancel / Confirm footer with an in-button spinner. The
 * dialog is controlled so the caller's action hook can keep it open while the
 * action runs and close it from `onSuccess`.
 */
export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  isExecuting = false,
  confirmLabel = "Confirm",
  confirmVariant = "destructive",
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
      <AlertDialogContent className="sm:max-w-[425px]" onClick={stop}>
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
