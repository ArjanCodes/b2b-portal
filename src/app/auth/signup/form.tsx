"use client";
import { signupAction } from "@/actions/auth/signup";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const SignupForm = () => {
  const router = useRouter();

  return (
    <form
      action={async (formData) => {
        const res = await signupAction(formData);
        const error = res?.data?.error;
        if (error) {
          toast.error(error);
        } else {
          toast.success(
            "Successfully signed up! Please check your email to verify your account.",
          );
          router.push("/auth/email-verification");
        }
      }}
      className="space-y-4"
    >
      <div className="grid gap-2">
        <Label htmlFor="name">Full name</Label>
        <Input id="name" name="name" placeholder="John Doe" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="organizationName">Organization name</Label>
        <Input
          id="organizationName"
          name="organizationName"
          placeholder="Acme Inc"
          required
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="m@example.com"
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" />
      </div>

      <SubmitButton className="mt-2 w-full">Create an account</SubmitButton>
    </form>
  );
};

export default SignupForm;
