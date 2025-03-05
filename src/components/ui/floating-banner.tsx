"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const bannerVariants = cva(
  "sticky left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 items-center justify-between gap-4 rounded-lg px-4 py-3 shadow-lg transition-all duration-300 ease-in-out md:w-auto md:min-w-96 md:max-w-2xl md:px-6",
  {
    variants: {
      position: {
        top: "top-4 animate-in slide-in-from-top",
        bottom: "bottom-4 animate-in slide-in-from-bottom",
      },
      variant: {
        default: "bg-background text-foreground border",
        primary: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        destructive: "bg-destructive text-destructive-foreground",
        success: "bg-green-500 text-white",
        warning: "bg-yellow-500 text-white",
      },
    },
    defaultVariants: {
      position: "top",
      variant: "default",
    },
  },
);

export interface StickyBannerProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof bannerVariants> {
  onClose?: () => void;
  showCloseButton?: boolean;
}

const FloatingBanner = React.forwardRef<HTMLDivElement, StickyBannerProps>(
  (
    {
      className,
      position,
      variant,
      onClose,
      showCloseButton = true,
      children,
      ...props
    },
    ref,
  ) => {
    const [isVisible, setIsVisible] = React.useState(true);

    const handleClose = () => {
      setIsVisible(false);
      onClose?.();
    };

    if (!isVisible) {
      return null;
    }

    return (
      <div
        ref={ref}
        className={cn(bannerVariants({ position, variant }), className)}
        {...props}
      >
        <div className="flex-1">{children}</div>
        {showCloseButton && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 rounded-full"
            onClick={handleClose}
            aria-label="Close banner"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    );
  },
);
FloatingBanner.displayName = "FloatingBanner";

export { FloatingBanner };
