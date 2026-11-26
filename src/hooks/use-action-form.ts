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
import type { z } from "zod";
import { runWithFeedback } from "./run-with-feedback";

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
  successMessage?: string;
  errorMessage?: string;
  toastOnError?: boolean;
  persistErrorToast?: boolean;
  onSuccess?: (args: ActionResultArgs<S, Data>) => void;
  onError?: (args: {
    serverError?: ServerError;
    form: UseFormReturn<FormValues<S>>;
  }) => void;
  onSettled?: (args: Omit<ActionResultArgs<S, Data>, "data">) => void;
};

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
    // @hookform/resolvers overloads cannot infer generic z.ZodType schemas.
    resolver: zodResolver(schema as never) as unknown as Resolver<
      FormValues<S>
    >,
    defaultValues: options.defaultValues,
    mode: options.mode,
  });

  const { executeAsync: run, isExecuting } = useAction(action);

  const executeAsync = (actionInput: Parameters<typeof run>[0]) => {
    const input = actionInput as z.input<S>;
    return runWithFeedback(() => run(actionInput), {
      successMessage: options.successMessage,
      errorMessage: options.errorMessage,
      toastOnError: options.toastOnError,
      errorToast: options.persistErrorToast
        ? { duration: Number.POSITIVE_INFINITY, closeButton: true }
        : undefined,
      onSuccess: (data) => options.onSuccess?.({ data, input, form }),
      onError: (serverError) => options.onError?.({ serverError, form }),
      onSettled: () => options.onSettled?.({ input, form }),
    });
  };

  const onSubmit = form.handleSubmit((values) =>
    executeAsync(values as Parameters<typeof run>[0]),
  );

  return { form, onSubmit, executeAsync, isExecuting };
}
