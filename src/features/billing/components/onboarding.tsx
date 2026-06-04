"use client";

import { useTour } from "@/components/tour";
import { useEffect } from "react";

type Props = {};

export const Onboarding = (props: Props) => {
  const {
    actions: { startTour },
  } = useTour();

  useEffect(() => {
    startTour("BILLING");
  }, []);

  return null;
};
