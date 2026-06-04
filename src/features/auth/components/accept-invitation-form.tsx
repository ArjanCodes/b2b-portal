"use client";

import { acceptInvitationAction } from "@/features/auth/actions";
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
import { acceptInvitationSchema } from "@/features/auth/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { Loader2Icon } from "lucide-react";
import { useSearchParams } from "next/navigation";

export function AcceptInvitationForm() {
  const searchParams = useSearchParams();

  const { form, onSubmit, isExecuting } = useActionForm(
    acceptInvitationSchema,
    acceptInvitationAction,
    {
      defaultValues: {
        code: searchParams.get("code") || "",
        // Url encoded searchParams.get("email")
        email: searchParams.get("email") || "",
      },
      errorMessage: "Something went wrong, please try again.",
    },
  );

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid w-full gap-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email address</FormLabel>
              <FormControl>
                <Input
                  placeholder="info@example.com"
                  type="email"
                  readOnly={!!searchParams.get("email")}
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
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Invitation code</FormLabel>
              <FormControl>
                <Input type="text" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button
          type="submit"
          className="mt-4 w-full"
          size="lg"
          disabled={isExecuting}
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Submit
        </Button>
      </form>
    </Form>
  );
}
