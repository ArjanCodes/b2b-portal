"use client";

import type { OnboardingTour } from "@prisma/client";
import { useEffect } from "react";
import { useTour } from "./TourContext";

export const StartTour = ({ tour }: { tour: OnboardingTour }) => {
  const {
    actions: { startTour },
  } = useTour();

  useEffect(() => {
    startTour(tour);
  }, [startTour, tour]);

  return null;
};
