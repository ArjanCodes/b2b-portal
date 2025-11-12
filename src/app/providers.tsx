"use client";

import { OnbordaProvider } from "@/components/onborda";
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
        <OnbordaProvider>{children}</OnbordaProvider>
      </ThemeProvider>
    </JotaiProvider>
  );
};
