"use client";

import { useOnborda } from "@/components/onborda";
import { useEffect } from "react";

export const Onboarding = () => {
  const { startOnborda } = useOnborda();

  useEffect(() => {
    startOnborda("LEARNER");
  }, []);

  return null;
};
