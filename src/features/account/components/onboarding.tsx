import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCurrentSession } from "@/lib/auth/session";
import { OnboardingForm } from "./onboarding-form";

export const Onboarding = async () => {
  const authed = await getCurrentSession();

  if (!authed) {
    return null;
  }

  const { user } = authed;

  return (
    <div>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-2xl">Onboarding Settings</CardTitle>
          <CardDescription>Manage your onboarding experience.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <OnboardingForm
            isOnboardingEnabled={user.isOnboardingEnabled}
            completedOnboardingTours={user.completedOnboardingTours}
          />
        </CardContent>
      </Card>
    </div>
  );
};
