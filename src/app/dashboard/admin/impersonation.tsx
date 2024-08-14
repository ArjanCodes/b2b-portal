import { getUserById } from "@/lib/crud/users";
import { UserCheck } from "lucide-react";
import { impersonationCookie } from "../../../lib/impersonation";
import { EndImpersonation } from "./end-impersonation";

export const Impersonation = async () => {
  const value = impersonationCookie.read();

  if (!value || !value.targetUserId) {
    return null;
  }

  const impersonatedUser = await getUserById(value.targetUserId);

  if (!impersonatedUser) {
    return null;
  }

  return (
    <div className="sticky bottom-0 left-0 right-0 m-2 rounded border bg-destructive p-2 shadow-lg">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2 text-destructive-foreground">
          <UserCheck className="h-5 w-5" />
          <span className="font-medium">
            You are now impersonating {impersonatedUser.name}
          </span>
        </div>
        <EndImpersonation />
      </div>
    </div>
  );
};
