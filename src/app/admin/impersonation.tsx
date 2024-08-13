import { getUserById } from "@/lib/crud/users";
import { UserCheck } from "lucide-react";
import { EndImpersonation } from "./end-impersonation";
import { impersonationCookie } from "./impersonation-cookie";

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
    <div className="sticky bottom-0 left-0 right-0 border-t-2 border-yellow-300 bg-yellow-100 p-2 shadow-lg">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <UserCheck className="h-5 w-5 text-yellow-700" />
          <span className="font-medium text-yellow-700">
            Impersonating: {impersonatedUser.name} ({impersonatedUser.email})
          </span>
        </div>
        <EndImpersonation />
      </div>
    </div>
  );
};
