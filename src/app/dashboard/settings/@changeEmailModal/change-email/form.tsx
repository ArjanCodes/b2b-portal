"use client";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { changeEmailSchema } from "./validation";

type Props = {
  form: UseFormReturn<z.infer<typeof changeEmailSchema>>;
  tfaEnabled: boolean;
  executeAsync: (values: z.infer<typeof changeEmailSchema>) => any;
};

export const ChangeEmailForm = (props: Props) => {
  const { form, executeAsync, tfaEnabled } = props;

  async function onSubmit(values: z.infer<typeof changeEmailSchema>) {
    const result = await executeAsync(values);

    if (!result?.serverError) {
      toast.success("Email changed successfully");
    } else {
      toast.error(result?.serverError || "Something went wrong");
    }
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
