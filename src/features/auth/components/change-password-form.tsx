"use client";
import { Loader2Icon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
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
import { changePasswordAction } from "@/features/auth/actions";
import { changePasswordSchema } from "@/features/auth/schema";
import { useActionForm } from "@/hooks/use-action-form";

export const ChangePasswordForm = (props: {
  successMessage: string;
  errorMessage: string;
  submitLabel: string;
}) => {
  const router = useRouter();

  const params = useParams<{
    token?: string;
  }>();

  const { form, onSubmit, isExecuting } = useActionForm(
    changePasswordSchema,
    changePasswordAction,
    {
      defaultValues: {
        password: "",
        confirmPassword: "",
        token: params.token || "",
      },
      successMessage: props.successMessage,
      errorMessage: props.errorMessage,
      onSuccess: () => router.push("/dashboard"),
    },
  );

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={onSubmit}
        className="space-y-4"
        id="change-password"
      >
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Password</FormLabel>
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
        <Button
          type="submit"
          disabled={isExecuting}
          className="w-full"
          form="change-password"
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          {props.submitLabel}
        </Button>
      </form>
    </Form>
  );
};
