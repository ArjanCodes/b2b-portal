import { verifyResetPassword } from "@/actions/auth";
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

type Props = {
  params: {
    token: string;
  };
};

const page = (props: Props) => {
  const { token } = props.params;

  return (
    <div className="mt-8">
      <Card className="mx-auto max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Reset your password</CardTitle>
          <CardDescription>
            Enter your new password below. Make sure it&apos;s at least 6
            characters long.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form action={verifyResetPassword}>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input name="password" type="password" id="password" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <Input
                name="confirmPassword"
                type="password"
                id="confirmPassword"
              />
            </div>
            <input type="hidden" name="token" value={token} />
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

export default page;
