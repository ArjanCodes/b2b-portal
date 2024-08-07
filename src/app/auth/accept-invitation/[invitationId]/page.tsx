import { validateLuciaSession } from "@/lib/auth";
import { getInvitationById } from "@/lib/crud/invitations";
import { notFound, redirect } from "next/navigation";
import { OTP } from "./otp";

const Page = async ({
  params: { invitationId },
}: {
  params: {
    invitationId: string;
  };
}) => {
  const { user } = await validateLuciaSession();

  if (user) {
    redirect("/dashboard");
  }

  const invitation = await getInvitationById(invitationId);

  if (!invitation) {
    notFound();
  }

  if (invitation.expiresAt < new Date()) {
    return (
      <div className="mx-auto grid w-[350px] place-items-center gap-6 xl:w-[410px]">
        <div className="grid gap-2">
          <h1 className="text-center text-3xl font-bold">Invitation Expired</h1>
          <p className="text-muted-foreground">
            The invitation you are trying to accept has expired. Please request
            a new invitation from the organization administrator.
          </p>
        </div>
      </div>
    );
  }

  if (invitation.status === "ACCEPTED") {
    return (
      <div className="mx-auto grid w-[350px] place-items-center gap-6 xl:w-[410px]">
        <div className="grid gap-2">
          <h1 className="text-center text-3xl font-bold">
            Invitation Already Accepted
          </h1>
          <p className="text-muted-foreground">
            The invitation you are trying to accept has already been accepted.
            Please log in to your account to continue.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-sm place-items-center gap-6">
      <div className="grid gap-2">
        <h1 className="text-center text-3xl font-bold">Accept Invitation</h1>
        <p className="text-muted-foreground">
          We&apos;ve sent a one-time password to your email address. Enter the
          code below to verify your invitation.
        </p>
      </div>
      <OTP />
    </div>
  );
};

export default Page;
