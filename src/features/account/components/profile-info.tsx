import { SettingsSection } from "@/components/dashboard/page-section";
import { getCurrentSession } from "@/lib/auth/session";
import { UpdateProfileForm } from "./update-profile-form";

export const ProfileInfo = async () => {
  const authed = await getCurrentSession();

  if (!authed) {
    return null;
  }

  const { user } = authed;

  return (
    <SettingsSection
      title="Profile Information"
      description="You can update your profile information here."
    >
      <UpdateProfileForm name={user.name} email={user.email} />
    </SettingsSection>
  );
};
