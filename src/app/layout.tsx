import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import { Inter as FontSans } from "next/font/google";
import "./globals.css";

const fontSans = FontSans({
  subsets: ["latin"],
  variable: "--font-sans",
});
export const metadata: Metadata = {
  title: "ArjanCodes - Sales Portal",
  description: "Sales Portal for ArjanCodes",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          fontSans.variable,
        )}
      >
        {children}
        <Toaster
          toastOptions={{
            classNames: {
              error: "bg-red-500 text-white border-red-500",
              success: "bg-green-500 text-white border-green-500",
              info: "bg-blue-500 text-white border-blue-500",
              warning: "bg-yellow-500 text-white border-yellow-500",
            },
          }}
        />
      </body>
    </html>
  );
}
