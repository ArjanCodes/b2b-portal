"use client";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { verifyTotpAction } from "@/features/auth/actions";
import { verifyTotpSchema } from "@/features/auth/schema";
import { useActionForm } from "@/hooks/use-action-form";

export const VerifyTotpForm = (props: { next?: string }) => {
  const { form, onSubmit, isExecuting } = useActionForm(
    verifyTotpSchema,
    verifyTotpAction,
    {
      mode: "onChange",
      defaultValues: { code: "", next: props.next },
      errorMessage: "Failed to verify code",
    },
  );

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={onSubmit}
        onChange={onSubmit}
        className="grid w-full gap-6"
      >
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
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
        <Button type="submit" disabled={isExecuting}>
          {isExecuting ? (
            <Loader2Icon className="animate-spin" />
          ) : (
            "Verify code"
          )}
        </Button>
      </form>
    </Form>
  );
};
