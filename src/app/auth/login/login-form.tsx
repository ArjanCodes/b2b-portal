"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { loginAction } from "./action";

export const LoginForm = () => {
  const router = useRouter();

  return (
    <form
      action={async (formdata) => {
        const res = await loginAction(formdata);
        const message = res?.data?.error;

        if (message) {
          toast.error(message);
        } else {
          toast.success("Login successful");
          router.push("/dashboard");
        }
      }}
      id="login-form"
      className="space-y-4"
    >
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          name="email"
          placeholder="info@example.com"
          required
        />
      </div>
      <div className="grid gap-2">
        <div className="flex items-center">
          <Label htmlFor="password">Password</Label>
          <Link
            href="/auth/reset-password"
            className="ml-auto inline-block text-sm underline"
          >
            Forgot your password?
          </Link>
        </div>
        <Input id="password" name="password" type="password" required />
      </div>
      <SubmitButton form="login-form" className="w-full">
        Login
      </SubmitButton>
    </form>
  );
};
