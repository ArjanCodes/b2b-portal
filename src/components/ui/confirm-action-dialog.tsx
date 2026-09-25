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
import { cn } from "@/lib/utils";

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
  /** Where the dialog appears. "top-end" keeps it next to a header action. */
  placement?: "center" | "top-end";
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
  placement = "center",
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
      <AlertDialogContent
        className={cn(
          "sm:max-w-[440px]",
          placement === "top-end" &&
            "top-[88px] right-10 left-auto origin-top-right translate-x-0 translate-y-0 data-[state=closed]:slide-out-to-top-1 data-[state=open]:slide-in-from-top-1",
        )}
        onClick={stop}
      >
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
