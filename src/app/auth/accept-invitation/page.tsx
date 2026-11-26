import Link from "next/link";
import { AcceptInvitationForm } from "@/features/auth/components/accept-invitation-form";
import { redirectIfAuthenticated } from "@/lib/auth/rsc";

export default async function Page() {
  await redirectIfAuthenticated();

  return (
    <div className="mx-auto grid max-w-sm place-items-center gap-6">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Accept invitation</h1>
        <p className="text-muted-foreground">
          We&apos;ve sent an invitation code to your email address. Enter it
          below to accept your invitation.
        </p>
      </div>
      <AcceptInvitationForm />
      <div className="text-center text-sm">
        Already have an account?{" "}
        <Link href="/auth/login" className="underline">
          Sign in
        </Link>
      </div>
    </div>
  );
}
