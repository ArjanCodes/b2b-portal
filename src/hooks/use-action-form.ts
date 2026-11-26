"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { isNavigationError } from "next-safe-action";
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

  const { executeAsync: run, isExecuting } = useAction(action);

  const fail = (serverError?: ServerError) => {
    if (options.toastOnError !== false) {
      const message =
        (typeof serverError === "string" && serverError) ||
        options.errorMessage ||
        "Something went wrong";
      toast.error(
        message,
        options.persistErrorToast
          ? { duration: Number.POSITIVE_INFINITY, closeButton: true }
          : undefined,
      );
    }
    options.onError?.({ serverError, form });
  };

  // The action's revalidation can unmount this form together with the
  // result, so feedback must not wait for a post-render effect.
  const executeAsync = async (...args: Parameters<typeof run>) => {
    const input = args[0] as z.input<S>;
    try {
      const result = await run(...args);
      if (
        result?.serverError === undefined &&
        result?.validationErrors === undefined
      ) {
        if (options.successMessage) toast.success(options.successMessage);
        options.onSuccess?.({ data: result?.data, input, form });
      } else {
        fail(result.serverError);
      }
      options.onSettled?.({ input, form });
      return result;
    } catch (error) {
      if (!isNavigationError(error)) fail();
      options.onSettled?.({ input, form });
      throw error;
    }
  };

  const onSubmit = form.handleSubmit((values) =>
    executeAsync(...([values] as Parameters<typeof run>)),
  );

  return { form, onSubmit, executeAsync, isExecuting };
}
