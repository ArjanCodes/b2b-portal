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
import { useRouter } from "next/navigation";
import { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { twoFactorVerifySchema } from "./validation";

type Props = {
  form: UseFormReturn<z.infer<typeof twoFactorVerifySchema>>;
  executeAsync: (values: z.infer<typeof twoFactorVerifySchema>) => any;
  hasErrored: boolean;
  handleClose: () => void;
};

const VerifyTwoFactorAuthForm = (props: Props) => {
  const { form, executeAsync, hasErrored, handleClose } = props;
  const router = useRouter();

  async function onSubmit(values: z.infer<typeof twoFactorVerifySchema>) {
    await executeAsync(values);

    if (!hasErrored) {
      toast.success("Two factor authentication enabled");
      form.clearErrors();
    } else {
      toast.error("Failed to enable two factor authentication");
    }

    handleClose();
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
                <Input {...field} />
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
