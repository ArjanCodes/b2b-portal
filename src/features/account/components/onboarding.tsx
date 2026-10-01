import { SettingsSection } from "@/components/dashboard/page-section";
import { getCurrentSession } from "@/lib/auth/session";
import { OnboardingForm } from "./onboarding-form";

export const Onboarding = async () => {
  const authed = await getCurrentSession();

  if (!authed) {
    return null;
  }

  const { user } = authed;

  return (
    <SettingsSection
      title="Onboarding Settings"
      description="Manage your onboarding experience."
    >
      <OnboardingForm
        isOnboardingEnabled={user.isOnboardingEnabled}
        completedOnboardingTours={user.completedOnboardingTours}
      />
    </SettingsSection>
  );
};
