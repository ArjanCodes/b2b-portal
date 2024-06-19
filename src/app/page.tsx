import { Form } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { validateSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { logout } from "./auth/actions";

export default async function Page() {
  const { user } = await validateSession();
  if (!user) {
    return redirect("/auth/login");
  }
  return (
    <div className="p-8 space-y-4">
      <h1>Hi, {user.name}!</h1>
      <Form action={logout}>
        <div>
          <SubmitButton>Logout</SubmitButton>
        </div>
      </Form>
    </div>
  );
}
