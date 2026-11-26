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
          <CardTitle>Onboarding Settings</CardTitle>
          <CardDescription>Manage your onboarding experience.</CardDescription>
        </CardHeader>
        <CardContent>
          <OnboardingForm isOnboardingEnabled={user.isOnboardingEnabled} />
        </CardContent>
      </Card>
    </div>
  );
};
