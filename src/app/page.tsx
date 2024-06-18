import { Button } from "@/components/ui/button";
import { validateRequest } from "@/lib/auth";
import { Form } from "@/lib/form";
import { redirect } from "next/navigation";
import { logout } from "./auth/actions";

export default async function Page() {
  const { user } = await validateRequest();
  if (!user) {
    return redirect("/auth/login");
  }
  return (
    <div className="p-8 space-y-4">
      <h1>Hi, {user.name}!</h1>
      <Form action={logout}>
        <Button>Logout</Button>
      </Form>
    </div>
  );
}
