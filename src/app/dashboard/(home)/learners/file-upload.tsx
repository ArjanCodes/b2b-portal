"use client";

import { bulkCreateLearnersAction } from "@/actions/learner";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const formInput = z.object({
  bulkUpload: z.instanceof(File),
});

export const AddLearnersFileUpload = () => {
  const form = useForm<z.infer<typeof formInput>>({
    resolver: zodResolver(formInput),
  });

  const { executeAsync, isExecuting } = useAction(bulkCreateLearnersAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to create learners",
      );
    },
    onSuccess: () => {
      toast.success("Learners created successfully");
      form.reset();
    },
  });

  async function onSubmit(values: z.infer<typeof formInput>) {
    const formData = new FormData();
    formData.append("bulkUpload", values.bulkUpload);

    await executeAsync(formData);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="bulkUpload"
          render={({ field: { value, onChange, ...fieldProps } }) => (
            <FormItem>
              <FormLabel>Upload Learners File (.csv or .xlsx) </FormLabel>
              <FormControl>
                <Input
                  {...fieldProps}
                  type="file"
                  accept=".xlsx,.csv"
                  className="w-fit"
                  required
                  onChange={(event) =>
                    onChange(event.target.files && event.target.files[0])
                  }
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isExecuting || !form.formState.isValid}>
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Submit
        </Button>
      </form>
    </Form>
  );
};
