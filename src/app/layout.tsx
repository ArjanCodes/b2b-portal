import { Onborda, OnbordaProvider } from "@/components/onborda";
import OnboardingCard from "@/components/onborda/card";
import { steps } from "@/components/onborda/steps";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { config } from "@/config";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import { Inter as FontSans } from "next/font/google";
import "./globals.css";

const fontSans = FontSans({
  subsets: ["latin"],
  variable: "--font-sans",
});
export const metadata: Metadata = {
  title: "ArjanCodes - Business Portal",
  description: "Business Portal for ArjanCodes",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={cn(
          "overflow-y-hidden bg-background font-sans antialiased",
          fontSans.variable,
        )}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <OnbordaProvider>
            <Onborda
              steps={steps}
              cardComponent={OnboardingCard}
              shadowOpacity="0.8"
              shadowRgb="53,53,53"
              cardTransition={{ type: "spring", stiffness: 100, damping: 18 }}
              showOnborda={config.featureFlags.onboardingEnabled}
              interact
            >
              {children}
              <Toaster
                toastOptions={{
                  classNames: {
                    error:
                      "bg-destructive text-destructive-foreground border-destructive",
                    success: "bg-green-600 text-white border-green-600",
                    info: "bg-blue-500 text-white border-blue-500",
                    warning: "bg-yellow-500 text-white border-yellow-500",
                  },
                }}
              />
            </Onborda>
          </OnbordaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
