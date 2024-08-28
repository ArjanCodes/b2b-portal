"use client";
import { requestResetPasswordAction } from "@/actions/auth/reset-password";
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
import { requestResetPasswordSchema } from "@/validations/auth/reset-password";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

export const ResetPasswordForm = () => {
  const { executeAsync, isExecuting } = useAction(requestResetPasswordAction, {
    onSuccess: () => {
      toast.success("Check your email for the reset link");
    },
    onError: (error) => {
      toast.error(
        error.error.serverError ||
          error.error.fetchError ||
          "Something went wrong requesting the reset link",
      );
    },
  });

  const form = useForm<z.infer<typeof requestResetPasswordSchema>>({
    resolver: zodResolver(requestResetPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (
    values: z.infer<typeof requestResetPasswordSchema>,
  ) => {
    await executeAsync(values);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email address</FormLabel>
              <FormControl>
                <Input placeholder="info@example.com" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" disabled={isExecuting} className="w-full">
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Continue
        </Button>
      </form>
    </Form>
  );
};
