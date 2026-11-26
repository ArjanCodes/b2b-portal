"use client";

import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { twoFactorVerifySchema } from "@/features/account/schema";

type Props = {
  form: UseFormReturn<z.infer<typeof twoFactorVerifySchema>>;
  onSubmit: FormEventHandler<HTMLFormElement>;
};

export const VerifyTwoFactorAuthForm = (props: Props) => {
  const { form, onSubmit } = props;

  return (
    <Form {...form}>
      <form noValidate id="verify-2fa" onSubmit={onSubmit}>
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
