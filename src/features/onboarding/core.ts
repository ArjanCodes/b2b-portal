import type { OnboardingTour } from "@prisma/client";

type OnboardingUser = {
  isOnboardingEnabled: boolean;
  completedOnboardingTours?: OnboardingTour[] | null;
};

type OnboardingSession = {
  impersonatedBy?: unknown;
};

/**
 * Determines whether the onboarding tour for a given page should be shown.
 *
 * A tour is shown only when the user is not being impersonated, has onboarding
 * enabled, and has not already completed that tour. Page-specific conditions
 * (e.g. the relevant list being empty, the organization being active) should be
 * AND-ed in at the call site.
 */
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
