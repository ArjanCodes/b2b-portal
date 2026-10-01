import { SettingsSection } from "@/components/dashboard/page-section";
import { getCurrentSession } from "@/lib/auth/session";
import { DisableTFA } from "./disable";
import { EnableTFA } from "./enable";

export const TwoFactorAuth = async () => {
  const user = (await getCurrentSession())?.user;

  return (
    <SettingsSection
      title="Two-Factor (2FA) Authentication"
      description="Add an extra layer of security to your account."
    >
      <div className="flex gap-2">
        {user?.twoFactorEnabled ? <DisableTFA /> : <EnableTFA />}
      </div>
    </SettingsSection>
  );
};
