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
import { SafeActionResult } from "next-safe-action";
import { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { twoFactorVerifySchema } from "./validation";

type Props = {
  form: UseFormReturn<z.infer<typeof twoFactorVerifySchema>>;
  executeAsync: (values: z.infer<typeof twoFactorVerifySchema>) => Promise<
    | SafeActionResult<
        string,
        z.ZodObject<
          {
            code: z.ZodString;
          },
          "strip",
          z.ZodTypeAny,
          {
            code: string;
          },
          {
            code: string;
          }
        >,
        readonly [],
        {
          _errors?: string[] | undefined;
          code?:
            | {
                _errors?: string[] | undefined;
              }
            | undefined;
        },
        readonly [],
        void
      >
    | undefined
  >;
};

const VerifyTwoFactorAuthForm = (props: Props) => {
  const { form, executeAsync } = props;

  async function onSubmit(values: z.infer<typeof twoFactorVerifySchema>) {
    const result = await executeAsync(values);

    if (!result?.serverError) {
      form.reset();
      toast.success("Two factor authentication enabled");
    } else {
      toast.error(result?.serverError || "Something went wrong");
    }
  }

  return (
    <Form {...form}>
      <form id="verify-2fa" onSubmit={form.handleSubmit(onSubmit)}>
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

export default VerifyTwoFactorAuthForm;
