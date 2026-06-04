"use client";

import type { Schema } from "next-safe-action/adapters/types";
import { useAction, type HookSafeActionFn } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";

type Options<Data> = {
  /** Toast shown on success. Omit to stay silent (e.g. when opening another dialog instead). */
  successMessage?: string;
  /** Fallback toast when the action returns no string `serverError`. */
  errorMessage?: string;
  /**
   * When to close the dialog. `"success"` (default) leaves it open on error so
   * the user can retry; `"settled"` closes whether the action succeeded or not.
   */
  closeOn?: "success" | "settled";
  /** Extra success side-effects (refresh, open a follow-up dialog…). */
  onSuccess?: (data?: Data) => void;
  onError?: () => void;
  onSettled?: () => void;
};

/**
 * The confirm-dialog counterpart to {@link useActionForm}: wires the open state,
 * a next-safe-action action, and the success/error toasts that every
 * "are you sure?" component repeats by hand. Pair with `ConfirmActionDialog`,
 * spreading `open`/`setOpen` and calling `executeAsync(input)` from `onConfirm`.
 */
export function useConfirmAction<
  ServerError,
  S extends Schema | undefined,
  const BAS extends readonly Schema[],
  CVE,
  CBAVE,
  Data,
>(
  action: HookSafeActionFn<ServerError, S, BAS, CVE, CBAVE, Data>,
  options: Options<Data> = {},
) {
  const [open, setOpen] = useState(false);
  const closeOn = options.closeOn ?? "success";

  const { executeAsync, isExecuting } = useAction(action, {
    onSuccess: ({ data }) => {
      if (options.successMessage) toast.success(options.successMessage);
      if (closeOn === "success") setOpen(false);
      options.onSuccess?.(data);
    },
    onError: ({ error }) => {
      const message =
        (typeof error.serverError === "string" && error.serverError) ||
        options.errorMessage ||
        "Something went wrong";
      toast.error(message);
      options.onError?.();
    },
    onSettled: () => {
      if (closeOn === "settled") setOpen(false);
      options.onSettled?.();
    },
  });

  return { open, setOpen, executeAsync, isExecuting };
}
