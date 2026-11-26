"use client";

import { Loader2Icon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { verifyEmailAction } from "@/features/auth/actions";
import { verifyEmailSchema } from "@/features/auth/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { ResendVerificationCode } from "./resend-verification-code";

export function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const { form, onSubmit, isExecuting } = useActionForm(
    verifyEmailSchema,
    verifyEmailAction,
    {
      mode: "onChange",
      defaultValues: { code: searchParams.get("code") || "" },
      successMessage:
        "Successfully verified your email! Redirecting you to your dashboard.",
      errorMessage: "Failed to verify",
      onSuccess: () => router.push("/dashboard"),
    },
  );

  return (
    <div className="grid w-full gap-6">
      <Form {...form}>
        <form
          noValidate
          onSubmit={onSubmit}
          onChange={onSubmit}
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
                      <InputOTPSlot
                        index={0}
                        className="size-12 text-xl sm:size-16"
                      />
                      <InputOTPSlot
                        index={1}
                        className="size-12 text-xl sm:size-16"
                      />
                      <InputOTPSlot
                        index={2}
                        className="size-12 text-xl sm:size-16"
                      />
                      <InputOTPSlot
                        index={3}
                        className="size-12 text-xl sm:size-16"
                      />
                      <InputOTPSlot
                        index={4}
                        className="size-12 text-xl sm:size-16"
                      />
                      <InputOTPSlot
                        index={5}
                        className="size-12 text-xl sm:size-16"
                      />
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
