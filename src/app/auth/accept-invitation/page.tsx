import { redirect } from "next/navigation";
import { AcceptInvitationForm } from "@/features/auth/components/accept-invitation-form";
import { validateBrowserSession } from "@/lib/auth/session";

export default async function Page() {
  const { user } = await validateBrowserSession();

  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto grid max-w-sm place-items-center gap-6">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Accept Invitation</h1>
        <p className="text-muted-foreground">
          We&apos;ve sent a one-time password (OTP) to your email address. Enter
          the code below to verify your invitation.
        </p>
      </div>
      <AcceptInvitationForm />
    </div>
  );
}
