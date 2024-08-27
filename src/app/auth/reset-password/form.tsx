"use client";
import { requestResetPasswordAction } from "@/actions/auth/reset-password";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { toast } from "sonner";

export const ResetPasswordForm = () => {
  return (
    <form
      action={async (formData) => {
        const res = await requestResetPasswordAction(formData);

        const error = res?.data?.error;

        if (error) {
          toast.error(error);
        }
      }}
      className="grid gap-4"
    >
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          name="email"
          type="email"
          id="email"
          placeholder="info@example.com"
        />
      </div>
      <SubmitButton className="w-full">Continue</SubmitButton>
    </form>
  );
};
