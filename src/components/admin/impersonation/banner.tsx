import { UserCheck } from "lucide-react";
import { validateBrowserSession } from "@/lib/auth/session";
import { EndImpersonation } from "./end";

export const ImpersonationBanner = async () => {
  const { user, session, organization } = await validateBrowserSession();

  if (!session || !session?.impersonatedBy) {
    return null;
  }

  return (
    <div className="sticky inset-x-0 bottom-0 m-2 rounded border bg-destructive p-2 shadow-lg">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2 text-destructive-foreground">
          <UserCheck className="size-5" />
          <span className="font-medium">
            You are now impersonating {user.name} ({organization.name})
          </span>
        </div>
        <EndImpersonation />
      </div>
    </div>
  );
};
