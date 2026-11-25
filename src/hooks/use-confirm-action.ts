"use client";

import { type HookSafeActionFn, useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";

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
