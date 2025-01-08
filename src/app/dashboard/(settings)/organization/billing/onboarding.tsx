"use client";

import { useOnborda } from "@/components/onborda";
import { useEffect } from "react";

type Props = {};

export const Onboarding = (props: Props) => {
  const { startOnborda } = useOnborda();

  useEffect(() => {
    startOnborda("BILLING");
  }, []);

  return null;
};
