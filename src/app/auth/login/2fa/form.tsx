"use client";
import { verifyTotpAction } from "@/actions/auth/verify-totp";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

export const VerifyTotpForm = () => {
  const { executeAsync, isExecuting } = useAction(verifyTotpAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to verify code",
      );
    },
    onSuccess: () => {
      toast.success("Code verified successfully");
    },
  });

  return (
    <form
      action={async (formData) => {
        await executeAsync(formData);
      }}
    >
      <div className="flex flex-col gap-4">
        <InputOTP maxLength={6} id="code" name="code">
          <InputOTPGroup>
            <InputOTPSlot index={0} className="size-16 text-xl" />
            <InputOTPSlot index={1} className="size-16 text-xl" />
            <InputOTPSlot index={2} className="size-16 text-xl" />
            <InputOTPSlot index={3} className="size-16 text-xl" />
            <InputOTPSlot index={4} className="size-16 text-xl" />
            <InputOTPSlot index={5} className="size-16 text-xl" />
          </InputOTPGroup>
        </InputOTP>
        <Button type="submit" size="lg" disabled={isExecuting}>
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Verify code
        </Button>
      </div>
    </form>
  );
};
