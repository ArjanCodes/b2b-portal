"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { type SingleInputActionFn, useAction } from "next-safe-action/hooks";
import type { ReactNode } from "react";
import { useForm, useFormState } from "react-hook-form";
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

// biome-ignore lint/suspicious/noExplicitAny: next-safe-action does not re-export the schema constraint type
type AnyUploadAction = SingleInputActionFn<unknown, any, unknown, unknown>;

type Props<Action extends AnyUploadAction> = {
  action: Action;
  fields?: Record<string, string>;
  description?: ReactNode;
  submitLabel: string;
  submitIcon?: ReactNode;
  successMessage: string;
  errorMessage: string;
  accept?: string;
  disabled?: boolean;
  inputId?: string;
  submitId?: string;
};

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
    await executeAsync(formData as Parameters<typeof executeAsync>[0]);
  });

  const { isValid } = useFormState({ control: form.control });
  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-col items-start gap-4"
      >
        <FormField
          control={form.control}
          name="bulkUpload"
          render={({ field: { value, onChange, ...fieldProps } }) => (
            <FormItem className="w-full max-w-sm">
              <FormControl>
                <Input
                  {...fieldProps}
                  type="file"
                  accept={accept}
                  aria-label="Upload file"
                  className="w-full"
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
          variant="outline"
          disabled={disabled || isExecuting || !isValid}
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
