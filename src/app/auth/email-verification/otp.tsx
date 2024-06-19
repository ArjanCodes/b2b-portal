import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Form } from "@/lib/form";
import { verifyEmail } from "../actions";

export function OTP() {
  return (
    <div className="gap-4 flex flex-col items-center">
      <Form action={verifyEmail}>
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
        <Button type="submit" size="lg">
          Verify OTP
        </Button>
      </Form>
    </div>
  );
}
