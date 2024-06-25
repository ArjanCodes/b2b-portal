"use client";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { SubmitButton } from "@/components/ui/submit-button";
import { toast } from "sonner";
import { verifyTotpAction } from "./action";

export const VerifyTotpForm = () => {
  return (
    <form
      action={async (formData) => {
        const result = await verifyTotpAction(formData);
        const { error } = result?.data ?? {};
        if (error) {
          toast.error(error);
        }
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
        <SubmitButton type="submit" size="lg">
          Verify code
        </SubmitButton>
      </div>
    </form>
  );
};
