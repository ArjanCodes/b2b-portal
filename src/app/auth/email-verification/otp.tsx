"use client";

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { SubmitButton } from "@/components/ui/submit-button";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { verifyEmailAction } from "./action";

export function OTP() {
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
            "Successfully verified your email! You can now log in.",
          );
          router.push("/dashboard");
        }
      }}
    >
      <div className="flex flex-col items-center gap-4">
        <InputOTP maxLength={6} id="code" name="code">
          <InputOTPGroup>
            <InputOTPSlot index={0} className="h-16 w-16 text-xl" />
            <InputOTPSlot index={1} className="h-16 w-16 text-xl" />
            <InputOTPSlot index={2} className="h-16 w-16 text-xl" />
            <InputOTPSlot index={3} className="h-16 w-16 text-xl" />
            <InputOTPSlot index={4} className="h-16 w-16 text-xl" />
            <InputOTPSlot index={5} className="h-16 w-16 text-xl" />
          </InputOTPGroup>
        </InputOTP>
        <SubmitButton type="submit" size="lg">
          Verify OTP
        </SubmitButton>
      </div>
    </form>
  );
}
