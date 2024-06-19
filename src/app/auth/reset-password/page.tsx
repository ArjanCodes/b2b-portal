import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form } from "@/lib/form";
import { requestResetPassword } from "../actions";

const Page = () => {
  return (
    <div className="flex items-center justify-center w-full mt-8">
      <div className="mx-auto max-w-md space-y-6 py-12">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-bold">Reset your password</h1>
          <p className="text-muted-foreground">
            Enter the email address associated with your account and we&apos;ll
            send you a link to reset your password.
          </p>
        </div>
        <Form action={requestResetPassword}>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input name="email" type="email" id="email" />
            </div>
            <Button type="submit" className="w-full">
              Continue
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
};

export default Page;
