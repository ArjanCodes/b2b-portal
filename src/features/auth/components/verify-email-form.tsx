"use client";

import { verifyEmailAction } from "@/features/auth/actions";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { verifyEmailSchema } from "@/features/auth/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { ResendVerificationCode } from "./resend-verification-code";

export function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const { executeAsync, isExecuting } = useAction(verifyEmailAction, {
    onSuccess: () => {
      toast.success(
        "Successfully verified your email! Redirecting you to your dashboard.",
      );
      router.push("/dashboard");
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to verify");
    },
  });

  const form = useForm<z.infer<typeof verifyEmailSchema>>({
    resolver: zodResolver(verifyEmailSchema),
    mode: "onChange",
    defaultValues: {
      code: searchParams.get("code") || "",
    },
  });

  async function onSubmit(values: z.infer<typeof verifyEmailSchema>) {
    if (values.code.length < 6 || values.code.length > 6) {
      return;
    }
    await executeAsync(values);
  }

  return (
    <div className="grid w-full gap-6">
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          onChange={form.handleSubmit(onSubmit)}
          className="grid w-full gap-6"
          id="verify-email-form"
        >
          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>One-Time Password</FormLabel>
                <FormControl>
                  <InputOTP maxLength={6} {...field}>
                    <InputOTPGroup>
                      <InputOTPSlot index={0} className="size-16 text-xl" />
                      <InputOTPSlot index={1} className="size-16 text-xl" />
                      <InputOTPSlot index={2} className="size-16 text-xl" />
                      <InputOTPSlot index={3} className="size-16 text-xl" />
                      <InputOTPSlot index={4} className="size-16 text-xl" />
                      <InputOTPSlot index={5} className="size-16 text-xl" />
                    </InputOTPGroup>
                  </InputOTP>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
      <div className="flex items-center gap-2">
        <Button
          type="submit"
          size="lg"
          className="w-fit"
          disabled={isExecuting}
          form="verify-email-form"
        >
          {isExecuting ? <Loader2Icon className="mr-2 animate-spin" /> : null}
          Verify email
        </Button>
        <ResendVerificationCode />
      </div>
    </div>
  );
}
