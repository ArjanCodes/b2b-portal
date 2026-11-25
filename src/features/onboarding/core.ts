import type { OnboardingTour } from "@prisma/client";

type OnboardingUser = {
  isOnboardingEnabled: boolean;
  completedOnboardingTours?: OnboardingTour[] | null;
};

type OnboardingSession = {
  impersonatedBy?: unknown;
};

export function shouldShowTour(
  user: OnboardingUser,
  session: OnboardingSession,
  tour: OnboardingTour,
): boolean {
  if (session.impersonatedBy) {
    return false;
  }

  if (!user.isOnboardingEnabled) {
    return false;
  }

  return !(user.completedOnboardingTours || []).includes(tour);
}
