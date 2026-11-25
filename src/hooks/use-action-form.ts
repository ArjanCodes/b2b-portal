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
