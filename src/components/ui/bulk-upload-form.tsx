"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { type SingleInputActionFn, useAction } from "next-safe-action/hooks";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { serverErrorMessage } from "@/lib/helpers/server-error";

const fileSchema = z.object({ bulkUpload: z.instanceof(File) });

/**
 * The widest next-safe-action hook action shape. `SingleInputActionFn` takes
 * four type params (`ServerError`, schema, shaped errors, `Data`) and the schema
 * constraint type is no longer re-exported, so we accept any concrete action and
 * let the call site fix the parameters via inference.
 */
// biome-ignore lint/suspicious/noExplicitAny: the schema constraint type is not re-exported by next-safe-action
type AnyUploadAction = SingleInputActionFn<unknown, any, unknown, unknown>;

type Props<Action extends AnyUploadAction> = {
  /** A next-safe-action action whose input is the uploaded `FormData`. */
  action: Action;
  /** Extra string fields appended to the FormData alongside the file (e.g. courseId). */
  fields?: Record<string, string>;
  description?: ReactNode;
  submitLabel: string;
  /** Icon shown on the submit button while idle. */
  submitIcon?: ReactNode;
  successMessage: string;
  errorMessage: string;
  accept?: string;
  disabled?: boolean;
  inputId?: string;
  submitId?: string;
};

/**
 * The shared "upload a spreadsheet and submit it to an action" form. Owns the
 * file picker, its validation, the FormData assembly, and the success/error
 * toasts — leaving each call site to supply only the action, any extra fields,
 * and the copy.
 */
export function BulkUploadForm<Action extends AnyUploadAction>({
  action,
  fields,
  description,
  submitLabel,
  submitIcon,
  successMessage,
  errorMessage,
  accept = ".xlsx,.csv",
  disabled,
  inputId,
  submitId,
}: Props<Action>) {
  const form = useForm<z.infer<typeof fileSchema>>({
    resolver: zodResolver(fileSchema),
  });

  const { executeAsync, isExecuting } = useAction(action, {
    onError: ({ error }) => {
      toast.error(serverErrorMessage(error.serverError, errorMessage));
    },
    onSuccess: () => {
      toast.success(successMessage);
      form.reset();
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    const formData = new FormData();
    formData.append("bulkUpload", values.bulkUpload);
    for (const [key, value] of Object.entries(fields ?? {})) {
      formData.append(key, value);
    }
    // The action's input schema is `zfd.formData(...)`, so its input type is
    // `FormData`; the generic signature just can't express that constraint.
    await executeAsync(formData as Parameters<typeof executeAsync>[0]);
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="flex gap-2">
        <FormField
          control={form.control}
          name="bulkUpload"
          render={({ field: { value, onChange, ...fieldProps } }) => (
            <FormItem>
              <FormControl>
                <Input
                  {...fieldProps}
                  type="file"
                  accept={accept}
                  className="w-full"
                  required
                  onChange={(event) => onChange(event.target.files?.[0])}
                  id={inputId}
                />
              </FormControl>
              {description ? (
                <FormDescription>{description}</FormDescription>
              ) : null}
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          disabled={disabled || isExecuting || !form.formState.isValid}
          id={submitId}
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : (
            submitIcon
          )}
          {submitLabel}
        </Button>
      </form>
    </Form>
  );
}
