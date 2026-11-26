"use client";

import { type HookSafeActionFn, useAction } from "next-safe-action/hooks";
import { useState } from "react";
import type { z } from "zod";
import { runWithFeedback } from "./run-with-feedback";

type Options<Data> = {
  successMessage?: string;
  errorMessage?: string;
  closeOn?: "success" | "settled";
  initialOpen?: boolean;
  onSuccess?: (data?: Data) => void;
  onError?: () => void;
  onSettled?: () => void;
};

export function useConfirmAction<
  ServerError,
  S extends z.ZodType | undefined,
  ShapedErrors,
  Data,
>(
  action: HookSafeActionFn<ServerError, S, ShapedErrors, Data>,
  options: Options<Data> = {},
) {
  const [open, setOpen] = useState(options.initialOpen ?? false);
  const closeOn = options.closeOn ?? "success";
  const { executeAsync: run, isExecuting } = useAction(action);

  const executeAsync = (...args: Parameters<typeof run>) =>
    runWithFeedback(() => run(...args), {
      successMessage: options.successMessage,
      errorMessage: options.errorMessage,
      onSuccess: (data) => {
        if (closeOn === "success") setOpen(false);
        options.onSuccess?.(data);
      },
      onError: () => options.onError?.(),
      onSettled: () => {
        if (closeOn === "settled") setOpen(false);
        options.onSettled?.();
      },
    });

  return { open, setOpen, executeAsync, isExecuting };
}
