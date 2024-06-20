import { requestResetPassword } from "@/actions/auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import Link from "next/link";

const Page = () => {
  return (
    <div className="mt-8">
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Reset your password</CardTitle>
          <CardDescription>
            Enter the email address associated with your account and we&apos;ll
            send you a link to reset your password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form action={requestResetPassword}>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input name="email" type="email" id="email" />
            </div>
          </Form>
          <SubmitButton className="w-full mt-2">Continue</SubmitButton>
          <div className="mt-4 text-center text-sm">
            Changed your mind?{" "}
            <Link href="/auth/login" className="underline">
              Back to login
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
