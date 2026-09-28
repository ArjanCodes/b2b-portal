import type { Metadata } from "next";
import { Inter as FontSans } from "next/font/google";
import { Tour } from "@/components/tour";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import "./globals.css";
import { Providers } from "./providers";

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
        className={cn("bg-background font-sans antialiased", fontSans.variable)}
      >
        <Providers>
          <Tour>
            {children}
            <Toaster
              toastOptions={{
                classNames: {
                  error:
                    "bg-destructive-surface text-destructive-foreground border-destructive-surface",
                  success: "bg-green-600 text-white border-green-600",
                  info: "bg-blue-500 text-white border-blue-500",
                  warning: "bg-yellow-500 text-white border-yellow-500",
                },
              }}
            />
          </Tour>
        </Providers>
      </body>
    </html>
  );
}
