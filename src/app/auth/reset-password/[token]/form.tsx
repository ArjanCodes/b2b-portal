"use client";
import { changePasswordAction } from "@/actions/auth/change-password";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export const ChangePasswordForm = ({ token }: { token: string }) => {
  const router = useRouter();

  return (
    <form
      action={async (formData) => {
        const res = await changePasswordAction(formData);

        const error = res?.data?.error;

        if (error) {
          toast.error(error);
        } else {
          toast.success("Password changed successfully");
          router.push("/auth/login");
        }
      }}
      className="grid gap-6"
    >
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input name="password" type="password" id="password" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">Confirm Password</Label>
        <Input name="confirmPassword" type="password" id="confirmPassword" />
      </div>
      <input type="hidden" name="token" value={token} />
      <SubmitButton className="w-full">Continue</SubmitButton>
    </form>
  );
};
