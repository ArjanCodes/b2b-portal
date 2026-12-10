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
import { changePasswordAction } from "@/features/account/actions";
import { changePasswordSchema } from "@/features/account/schema";
import { useActionForm } from "@/hooks/use-action-form";

export const ChangePasswordForm = () => {
  const { form, onSubmit, isExecuting } = useActionForm(
    changePasswordSchema,
    changePasswordAction,
    {
      mode: "onChange",
      defaultValues: {},
      successMessage: "Password changed successfully",
      errorMessage: "Failed to change password",
      onSuccess: ({ form }) => form.clearErrors(),
      onError: ({ form }) => form.clearErrors(),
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
            name="currentPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Current password</FormLabel>
                <FormControl>
                  <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="newPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm password</FormLabel>
                <FormControl>
                  <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button
          variant="outline"
          type="submit"
          disabled={isExecuting || !isDirty || !isValid}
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
