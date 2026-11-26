"use client";

import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { changeEmailSchema } from "@/features/account/schema";

type Props = {
  form: UseFormReturn<z.infer<typeof changeEmailSchema>>;
  tfaEnabled: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export const ChangeEmailForm = (props: Props) => {
  const { form, onSubmit, tfaEnabled } = props;

  return (
    <Form {...form}>
      <form noValidate id="change-email-form" onSubmit={onSubmit}>
        <div className="grid gap-6">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Enter new email</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    placeholder="info@example.com"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {tfaEnabled ? (
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Enter two-factor code</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="123456" />
                  </FormControl>
                  <FormDescription>
                    Since you have 2FA enabled, you need to provide a valid code
                    to change your email.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : (
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Enter your password</FormLabel>
                  <FormControl>
                    <Input {...field} type="password" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>
      </form>
    </Form>
  );
};
