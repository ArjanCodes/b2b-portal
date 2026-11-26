"use client";
import { Loader2Icon } from "lucide-react";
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
import { requestResetPasswordAction } from "@/features/auth/actions";
import { requestResetPasswordSchema } from "@/features/auth/schema";
import { useActionForm } from "@/hooks/use-action-form";

export const ResetPasswordForm = () => {
  const { form, onSubmit, isExecuting } = useActionForm(
    requestResetPasswordSchema,
    requestResetPasswordAction,
    {
      defaultValues: { email: "" },
      successMessage: "Check your email for the reset link",
      errorMessage: "Something went wrong requesting the reset link",
    },
  );

  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email address</FormLabel>
              <FormControl>
                <Input placeholder="info@example.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isExecuting} className="w-full">
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Send reset link
        </Button>
      </form>
    </Form>
  );
};
