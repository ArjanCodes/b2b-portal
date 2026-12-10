"use client";

import { Loader2Icon } from "lucide-react";
import Link from "next/link";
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
import { loginAction } from "@/features/auth/actions";
import { loginSchema } from "@/features/auth/schema";
import { useActionForm } from "@/hooks/use-action-form";

export const LoginForm = (props: { next?: string }) => {
  const { form, onSubmit, isExecuting } = useActionForm(
    loginSchema,
    loginAction,
    {
      mode: "onSubmit",
      defaultValues: { email: "", password: "", next: props.next },
      successMessage: "Signed in",
      toastOnError: false,
      onError: ({ serverError, form }) =>
        form.setError("root", {
          type: "manual",
          message: serverError || "Failed to sign in",
        }),
    },
  );

  const { errors } = useFormState({ control: form.control });
  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="info@example.com"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center">
                  <FormLabel>Password</FormLabel>
                  <Link
                    href="/auth/reset-password"
                    className="ml-auto inline-block text-sm underline"
                  >
                    Forgot your password?
                  </Link>
                </div>
                <FormControl>
                  <Input type="password" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        {errors.root ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {errors.root.message}
          </p>
        ) : null}
        <Button type="submit" disabled={isExecuting} className="w-full">
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Sign in
        </Button>
      </form>
    </Form>
  );
};
