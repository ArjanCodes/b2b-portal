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
          fontSans.variable
        )}
      >
        {children}
        <Toaster
          toastOptions={{
            classNames: {
              error: "bg-red-500 text-white",
              success: "bg-green-500 text-white",
              info: "bg-blue-500 text-white",
              warning: "bg-yellow-500 text-white",
            },
          }}
        />
      </body>
    </html>
  );
}
