import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateBrowserSession } from "@/lib/auth/session";
import { OnboardingForm } from "./form";

export const Onboarding = async () => {
  const { user } = await validateBrowserSession();

  if (!user) {
    return null;
  }

  return (
    <div>
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-2xl">Onboarding Settings</CardTitle>
          <CardDescription>
            Manage your onboarding experience and individual tours
          </CardDescription>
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
