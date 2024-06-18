import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form } from "@/lib/form";
import { login } from "../actions";

export default async function Page() {
  return (
    <div className="mx-auto w-full p-8">
      <h1>Sign in</h1>
      <Form action={login}>
        <div className="max-w-xl">
          <Label htmlFor="email">Email</Label>
          <Input type="email" name="email" id="email" />

          <Label htmlFor="password">Password</Label>
          <Input type="password" name="password" id="password" />

          <Button className="mt-4" type="submit">
            Continue
          </Button>
        </div>
      </Form>
    </div>
  );
}
