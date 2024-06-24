import { verifyTwoFactorAuth } from "@/actions/auth";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const TFAForm = () => {
  return (
    <Form id="verify-2fa" action={verifyTwoFactorAuth}>
      <div className="space-y-2">
        <Label htmlFor="code">Enter Code</Label>
        <Input id="code" placeholder="Enter Code" name="code" />
      </div>
    </Form>
  );
};
