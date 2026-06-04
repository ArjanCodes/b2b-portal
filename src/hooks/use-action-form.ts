"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Schema } from "next-safe-action/adapters/types";
import type { HookSafeActionFn } from "next-safe-action/hooks";
import { useAction } from "next-safe-action/hooks";
import {
  useForm,
  type DefaultValues,
  type UseFormProps,
  type UseFormReturn,
} from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

type ActionResultArgs<S extends z.ZodType, Data> = {
  data?: Data;
  input: z.input<S>;
  form: UseFormReturn<z.input<S>>;
};

type Options<S extends z.ZodType, ServerError, Data> = {
  defaultValues?: DefaultValues<z.input<S>>;
  mode?: UseFormProps<z.input<S>>["mode"];
  /** Toast shown on success. Omit to stay silent. */
  successMessage?: string;
  /** Fallback toast when the action returns no `serverError`. */
  errorMessage?: string;
  /** Set false when the form shows the error inline (e.g. via `form.setError`). */
  toastOnError?: boolean;
  /** Extra success side-effects (close a dialog, redirect, reset the form…). */
  onSuccess?: (args: ActionResultArgs<S, Data>) => void;
  onError?: (args: {
    serverError?: ServerError;
    form: UseFormReturn<z.input<S>>;
  }) => void;
  onSettled?: (args: Omit<ActionResultArgs<S, Data>, "data">) => void;
};

/**
 * Wires `react-hook-form` to a next-safe-action action and folds in the toast
 * success/error handling that every form in the app repeats by hand. Returns the
 * `form` (spread into `<Form>`), an `onSubmit` ready for `<form onSubmit>`, and
 * `isExecuting` for the submit button. Per-form side-effects flow through the
 * `onSuccess`/`onSettled` callbacks, which receive the live `form` instance.
 */
export function useActionForm<
  ServerError,
  S extends z.ZodType,
  const BAS extends readonly Schema[],
  CVE,
  CBAVE,
  Data,
>(
  schema: S,
  action: HookSafeActionFn<ServerError, S, BAS, CVE, CBAVE, Data>,
  options: Options<S, ServerError, Data> = {},
) {
  const form = useForm<z.input<S>>({
    resolver: zodResolver(schema),
    defaultValues: options.defaultValues,
    mode: options.mode,
  });

  const { executeAsync, isExecuting } = useAction(action, {
    onSuccess: ({ data, input }) => {
      if (options.successMessage) toast.success(options.successMessage);
      options.onSuccess?.({ data, input, form });
    },
    onError: ({ error }) => {
      if (options.toastOnError !== false) {
        const message =
          (typeof error.serverError === "string" && error.serverError) ||
          options.errorMessage ||
          "Something went wrong";
        toast.error(message);
      }
      options.onError?.({ serverError: error.serverError, form });
    },
    onSettled: options.onSettled
      ? ({ input }) => options.onSettled?.({ input, form })
      : undefined,
  });

  const onSubmit = form.handleSubmit((values) => executeAsync(values));

  return { form, onSubmit, executeAsync, isExecuting };
}
