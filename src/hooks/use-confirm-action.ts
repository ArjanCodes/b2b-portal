"use client";

import { isNavigationError } from "next-safe-action";
import { type HookSafeActionFn, useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";

type Options<Data> = {
  successMessage?: string;
  errorMessage?: string;
  closeOn?: "success" | "settled";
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
  const [open, setOpen] = useState(false);
  const closeOn = options.closeOn ?? "success";
  const { executeAsync: run, isExecuting } = useAction(action);

  const fail = (serverError?: ServerError) => {
    toast.error(
      (typeof serverError === "string" && serverError) ||
        options.errorMessage ||
        "Something went wrong",
    );
    options.onError?.();
  };

  const settle = () => {
    if (closeOn === "settled") setOpen(false);
    options.onSettled?.();
  };

  // The action's revalidation can unmount this component together with the
  // result, so feedback must not wait for a post-render effect.
  const executeAsync = async (...args: Parameters<typeof run>) => {
    try {
      const result = await run(...args);
      if (
        result?.serverError === undefined &&
        result?.validationErrors === undefined
      ) {
        if (options.successMessage) toast.success(options.successMessage);
        if (closeOn === "success") setOpen(false);
        options.onSuccess?.(result?.data);
      } else {
        fail(result.serverError);
      }
      settle();
      return result;
    } catch (error) {
      if (!isNavigationError(error)) fail();
      settle();
      throw error;
    }
  };

  return { open, setOpen, executeAsync, isExecuting };
}
