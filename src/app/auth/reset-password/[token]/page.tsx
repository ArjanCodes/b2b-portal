import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Link from "next/link";
import { ChangePasswordForm } from "./change-password-form";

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
          <ChangePasswordForm token={token} />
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
