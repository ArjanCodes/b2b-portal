"use client";
import { updateOrganizationAction } from "@/actions/organization/update";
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
import { updateOrganizationSchema } from "../../../validations/organization/update";

type Props = {
  name: string;
};

export const UpdateOrganizationForm = (props: Props) => {
  const { name } = props;

  const { executeAsync, isExecuting } = useAction(updateOrganizationAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError ||
          error.serverError ||
          "Failed to update organization",
      );
    },
    onSuccess: () => {
      toast.success("Organization details updated");
      form.clearErrors();
    },
    onSettled: ({ input }) => {
      form.reset(input);
    },
  });

  const form = useForm<z.infer<typeof updateOrganizationSchema>>({
    resolver: zodResolver(updateOrganizationSchema),
    mode: "onChange",
    defaultValues: {
      organizationName: name,
    },
  });

  async function onSubmit(values: z.infer<typeof updateOrganizationSchema>) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 gap-4">
          <FormField
            control={form.control}
            name="organizationName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Organization name</FormLabel>
                <FormControl>
                  <Input placeholder="Acme Inc" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button
          type="submit"
          disabled={
            isExecuting || !form.formState.isDirty || !form.formState.isValid
          }
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save changes
        </Button>
      </form>
    </Form>
  );
};
