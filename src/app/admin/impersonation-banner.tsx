import { EndImpersonation } from "@/app/admin/end-impersonation";
import { getUserById } from "@/lib/crud/users";
import { impersonationCookie } from "@/lib/impersonation";
import { UserCheck } from "lucide-react";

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
    <div className="sticky inset-x-0 bottom-0 m-2 rounded border bg-destructive p-2 shadow-lg">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2 text-destructive-foreground">
          <UserCheck className="size-5" />
          <span className="font-medium">
            You are now impersonating {impersonatedUser.name}
          </span>
        </div>
        <EndImpersonation />
      </div>
    </div>
  );
};
