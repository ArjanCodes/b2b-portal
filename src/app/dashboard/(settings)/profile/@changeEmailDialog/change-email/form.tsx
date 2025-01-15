"use client";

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
import { changeEmailSchema } from "@/validations/user/change-email";
import { UseFormReturn } from "react-hook-form";
import { z } from "zod";

type Props = {
  form: UseFormReturn<z.infer<typeof changeEmailSchema>>;
  tfaEnabled: boolean;
  executeAsync: (values: z.infer<typeof changeEmailSchema>) => any;
};

export const ChangeEmailForm = (props: Props) => {
  const { form, executeAsync, tfaEnabled } = props;

  async function onSubmit(values: z.infer<typeof changeEmailSchema>) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form id="change-email-form" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="grid gap-6">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Enter new email</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="info@example.com" required />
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
                    <Input {...field} placeholder="123456" required />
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
                    <Input {...field} type="password" required />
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
