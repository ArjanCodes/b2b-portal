import { SettingsSection } from "@/components/dashboard/page-section";
import { ChangePasswordForm } from "./change-password-form";

export const ChangePassword = () => {
  return (
    <SettingsSection
      title="Change Password"
      description="You can change your password here. Make sure to use a strong password to keep your account secure. Once you change your password, you will be logged out from all devices."
    >
      <ChangePasswordForm />
    </SettingsSection>
  );
};
