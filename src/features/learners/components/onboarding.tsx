"use client";

import { useEffect } from "react";
import { useTour } from "@/components/tour";

export const Onboarding = () => {
  const {
    actions: { startTour },
  } = useTour();

  useEffect(() => {
    startTour("LEARNER");
  }, [startTour]);

  return null;
};
