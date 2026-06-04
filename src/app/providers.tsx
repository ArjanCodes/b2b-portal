"use client";

import { TourProvider } from "@/components/tour";
import { steps } from "@/components/tour/steps";
import { Provider as JotaiProvider } from "jotai";
import { ThemeProvider } from "next-themes";

export const Providers = ({ children }) => {
  return (
    <JotaiProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        disableTransitionOnChange
      >
        <TourProvider steps={steps}>{children}</TourProvider>
      </ThemeProvider>
    </JotaiProvider>
  );
};
