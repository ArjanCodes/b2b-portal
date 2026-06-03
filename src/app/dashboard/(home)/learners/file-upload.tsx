"use client";

import { bulkCreateLearnersAction } from "@/features/learners/actions";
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
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon } from "lucide-react";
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
      toast.error(error.serverError || "Failed to create learners");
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex gap-2">
        <FormField
          control={form.control}
          name="bulkUpload"
          render={({ field: { value, onChange, ...fieldProps } }) => (
            <FormItem>
              <FormControl>
                <Input
                  {...fieldProps}
                  type="file"
                  accept=".xlsx,.csv"
                  className="w-full"
                  required
                  onChange={(event) =>
                    onChange(event.target.files && event.target.files[0])
                  }
                  id="learner-step7"
                />
              </FormControl>
              <FormDescription>
                Make sure the file contains the columns: name, email, courseIds
                (optional).
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          disabled={isExecuting || !form.formState.isValid}
          id="learner-step8"
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : (
            <PlusIcon className="mr-2 size-4" />
          )}
          Add learners
        </Button>
      </form>
    </Form>
  );
};
