import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form } from "@/lib/form";
import { verifyResetPassword } from "../../actions";

type Props = {
  params: {
    token: string;
  };
};

const page = (props: Props) => {
  const { token } = props.params;

  return (
    <div className="flex items-center justify-center w-full mt-8">
      <div className="mx-auto max-w-md space-y-6 py-12">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold">Reset Your Password</h1>
          <p className="text-muted-foreground">
            Enter your new password below. Make sure it's at least 6 characters
            long.
          </p>
        </div>
        <Form action={verifyResetPassword}>
          <div className="space-y-4">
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
            <Button type="submit" className="w-full">
              Continue
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default page;
