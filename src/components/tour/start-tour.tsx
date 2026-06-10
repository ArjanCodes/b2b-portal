"use client";

import type { OnboardingTour } from "@prisma/client";
import { useEffect } from "react";
import { useTour } from "./TourContext";

/**
 * Fires the given onboarding tour on mount. Replaces the four byte-identical
 * per-feature `Onboarding` components that differed only by the tour name.
 */
export const StartTour = ({ tour }: { tour: OnboardingTour }) => {
  const {
    actions: { startTour },
  } = useTour();

  useEffect(() => {
    startTour(tour);
  }, [startTour, tour]);

  return null;
};
