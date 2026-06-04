"use client";

import { useTour } from "@/components/tour";
import { useEffect } from "react";

export const Onboarding = () => {
  const {
    actions: { startTour },
  } = useTour();

  useEffect(() => {
    startTour("LEARNER");
  }, []);

  return null;
};
