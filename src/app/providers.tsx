"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { TourProvider } from "@/components/tour";
import { steps } from "@/components/tour/steps";

export const Providers = ({ children }: { children: ReactNode }) => {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      <TourProvider steps={steps}>{children}</TourProvider>
    </ThemeProvider>
  );
};
