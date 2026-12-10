"use client";
import { Loader2Icon } from "lucide-react";
import { useFormState } from "react-hook-form";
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
import { updateOrganizationAction } from "@/features/organizations/actions/members";
import { updateOrganizationSchema } from "@/features/organizations/schema";
import { useActionForm } from "@/hooks/use-action-form";

type Props = {
  name: string;
  readOnly?: boolean;
};

export const UpdateOrganizationForm = (props: Props) => {
  const { name, readOnly = false } = props;

  const { form, onSubmit, isExecuting } = useActionForm(
    updateOrganizationSchema,
    updateOrganizationAction,
    {
      mode: "onChange",
      defaultValues: { organizationName: name },
      successMessage: "Organization details updated",
      errorMessage: "Failed to update organization",
      onSuccess: ({ form }) => form.clearErrors(),
      onSettled: ({ input, form }) => form.reset(input),
    },
  );

  const { isDirty, isValid } = useFormState({ control: form.control });
  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="max-w-160 space-y-8">
        <div className="grid grid-cols-1 gap-4">
          <FormField
            control={form.control}
            name="organizationName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Organization name</FormLabel>
                <FormControl>
                  <Input
                    placeholder="Acme Inc"
                    disabled={readOnly}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {!readOnly ? (
          <Button type="submit" disabled={isExecuting || !isDirty || !isValid}>
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Save changes
          </Button>
        ) : null}
      </form>
    </Form>
  );
};
