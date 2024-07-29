"use client";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import Image, { ImageProps } from "next/image";
import { useState } from "react";

export const ProductImage = (props: ImageProps) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative">
      <Image
        {...props}
        width={400}
        height={400}
        onLoad={() => setLoaded(true)}
        className={cn(
          "w-full rounded-lg object-cover",
          loaded ? "opacity-100" : "opacity-0",
        )}
      />
      {!loaded ? <Skeleton className="h-full w-full rounded-lg" /> : null}
    </div>
  );
};
