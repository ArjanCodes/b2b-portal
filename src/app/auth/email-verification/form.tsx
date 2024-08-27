"use client";

import { verifyEmailAction } from "@/actions/auth/verify-email";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { SubmitButton } from "@/components/ui/submit-button";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function VerifyEmailForm() {
  const router = useRouter();

  return (
    <form
      action={async (formData) => {
        const res = await verifyEmailAction(formData);
        const error = res?.data?.error;
        if (error) {
          toast.error(error);
        } else {
          toast.success(
            "Successfully verified your email! Redirecting you to your dashboard.",
          );
          router.push("/dashboard");
        }
      }}
    >
      <div className="flex flex-col items-center gap-4">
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
        <SubmitButton type="submit" size="lg" className="w-full">
          Verify OTP
        </SubmitButton>
      </div>
    </form>
  );
}
