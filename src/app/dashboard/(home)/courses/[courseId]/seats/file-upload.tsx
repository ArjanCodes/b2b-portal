"use client";

import { bulkSeatAssignmentAction } from "@/features/seats/actions";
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
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

type Props = {
  courseId: string;
  disabled?: boolean;
};

const formInput = z.object({
  bulkUpload: z.instanceof(File),
  courseId: z.string(),
});

export const BulkAssign = (props: Props) => {
  const { courseId, disabled } = props;

  const form = useForm<z.infer<typeof formInput>>({
    resolver: zodResolver(formInput),
    defaultValues: {
      courseId,
    },
  });

  const { executeAsync, isExecuting } = useAction(bulkSeatAssignmentAction, {
    onError: ({ error }) => {
      console.error(error);
      toast.error(error.serverError || "Failed to assign seats");
    },
    onSuccess: () => {
      toast.success("Seats assigned successfully");
      form.reset();
    },
  });

  async function onSubmit(values: z.infer<typeof formInput>) {
    const formData = new FormData();
    formData.append("bulkUpload", values.bulkUpload);
    formData.append("courseId", values.courseId);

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
                  id="seat-step8"
                />
              </FormControl>
              <FormDescription>
                Make sure the file contains the columns: name, email.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          disabled={disabled || isExecuting || !form.formState.isValid}
          id="seat-step9"
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Submit
        </Button>
      </form>
    </Form>
  );
};
