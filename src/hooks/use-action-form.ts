"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { HookSafeActionFn } from "next-safe-action/hooks";
import { useAction } from "next-safe-action/hooks";
import {
  type DefaultValues,
  type FieldValues,
  type Resolver,
  type UseFormProps,
  type UseFormReturn,
  useForm,
} from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

// react-hook-form's field values must be an object. A schema's output is always
// an object here, but TypeScript can't prove that from the generic bound alone,
// so we fall back to `FieldValues` to satisfy the constraint. We type the form on
// the schema's *output* so coerced fields (e.g. `z.coerce.number()`) surface as
// their parsed type to inputs and default values.
type FormValues<S extends z.ZodType> =
  z.output<S> extends FieldValues ? z.output<S> : FieldValues;

type ActionResultArgs<S extends z.ZodType, Data> = {
  data?: Data;
  input: z.input<S>;
  form: UseFormReturn<FormValues<S>>;
};

type Options<S extends z.ZodType, ServerError, Data> = {
  defaultValues?: DefaultValues<FormValues<S>>;
  mode?: UseFormProps<FormValues<S>>["mode"];
  /** Toast shown on success. Omit to stay silent. */
  successMessage?: string;
  /** Fallback toast when the action returns no `serverError`. */
  errorMessage?: string;
  /** Set false when the form shows the error inline (e.g. via `form.setError`). */
  toastOnError?: boolean;
  /** Keep the error toast open until dismissed, so a long message can be read. */
  persistErrorToast?: boolean;
  /** Extra success side-effects (close a dialog, redirect, reset the form…). */
  onSuccess?: (args: ActionResultArgs<S, Data>) => void;
  onError?: (args: {
    serverError?: ServerError;
    form: UseFormReturn<FormValues<S>>;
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
  ShapedErrors,
  Data,
>(
  schema: S,
  action: HookSafeActionFn<ServerError, S, ShapedErrors, Data>,
  options: Options<S, ServerError, Data> = {},
) {
  const form = useForm<FormValues<S>>({
    // The resolver validates the schema's input but yields its output; cast to
    // the output-typed form so coerced fields line up on both sides. The generic
    // `S` can't prove its input is an object to zodResolver's overloads, so we
    // route the cast through `unknown`.
    resolver: zodResolver(schema as never) as unknown as Resolver<
      FormValues<S>
    >,
    defaultValues: options.defaultValues,
    mode: options.mode,
  });

  const { executeAsync, isExecuting } = useAction(action, {
    onSuccess: ({ data, input }) => {
      if (options.successMessage) toast.success(options.successMessage);
      options.onSuccess?.({ data, input: input as z.input<S>, form });
    },
    onError: ({ error }) => {
      if (options.toastOnError !== false) {
        const message =
          (typeof error.serverError === "string" && error.serverError) ||
          options.errorMessage ||
          "Something went wrong";
        toast.error(
          message,
          options.persistErrorToast
            ? { duration: Number.POSITIVE_INFINITY, closeButton: true }
            : undefined,
        );
      }
      options.onError?.({ serverError: error.serverError, form });
    },
    onSettled: options.onSettled
      ? ({ input }) => options.onSettled?.({ input: input as z.input<S>, form })
      : undefined,
  });

  const onSubmit = form.handleSubmit((values) =>
    executeAsync(values as Parameters<typeof executeAsync>[0]),
  );

  return { form, onSubmit, executeAsync, isExecuting };
}
