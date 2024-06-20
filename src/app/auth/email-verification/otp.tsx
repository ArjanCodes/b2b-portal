import { verifyEmail } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";

export function OTP() {
  return (
    <Form action={verifyEmail}>
      <div className="gap-4 flex flex-col items-center">
        <InputOTP maxLength={6} id="code" name="code">
          <InputOTPGroup>
            <InputOTPSlot index={0} className="h-12 w-12 text-xl" />
            <InputOTPSlot index={1} className="h-12 w-12 text-xl" />
            <InputOTPSlot index={2} className="h-12 w-12 text-xl" />
            <InputOTPSlot index={3} className="h-12 w-12 text-xl" />
            <InputOTPSlot index={4} className="h-12 w-12 text-xl" />
            <InputOTPSlot index={5} className="h-12 w-12 text-xl" />
          </InputOTPGroup>
        </InputOTP>
        <Button type="submit">Verify OTP</Button>
      </div>
    </Form>
  );
}
