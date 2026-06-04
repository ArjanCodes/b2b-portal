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
import { twoFactorVerifySchema } from "@/features/account/schema";
import type { FormEventHandler } from "react";
import { UseFormReturn } from "react-hook-form";
import { z } from "zod";

type Props = {
  form: UseFormReturn<z.infer<typeof twoFactorVerifySchema>>;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export const VerifyTwoFactorAuthForm = (props: Props) => {
  const { form, onSubmit } = props;

  return (
    <Form {...form}>
      <form id="verify-2fa" onSubmit={onSubmit}>
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Enter code</FormLabel>
              <FormControl>
                <Input {...field} placeholder="123456" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </form>
    </Form>
  );
};
