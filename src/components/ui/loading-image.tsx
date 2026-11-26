"use client";
import { ImageOffIcon } from "lucide-react";
import Image from "next/image";
import type React from "react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

// Workaround for next/image keeping placeholder visible after load: https://github.com/vercel/next.js/issues/53329
export const LoadingImage: React.FC<LoadingImageProps> = ({ ...props }) => {
  const [status, setStatus] = useState<"loading" | "loaded" | "failed">(
    props.src ? "loading" : "failed",
  );
  const aspectRatio = `${props.width}/${props.height}`;

  if (status === "failed") {
    return (
      <div
        role="img"
        aria-label={props.alt}
        style={{ aspectRatio }}
        className={cn(
          "flex items-center justify-center rounded-md bg-muted text-muted-foreground",
          props.className,
        )}
      >
        <ImageOffIcon className="size-8" aria-hidden />
      </div>
    );
  }

  return (
    <>
      {status === "loading" && (
        <Skeleton style={{ aspectRatio }} className={props.className} />
      )}
      <Image
        {...props}
        loading="eager"
        alt={props.alt}
        className={cn(
          props.className,
          status === "loading" && "invisible absolute size-0",
        )}
        placeholder={undefined}
        onLoad={(event) => {
          props.onLoad?.(event);
          setStatus("loaded");
        }}
        onError={(event) => {
          props.onError?.(event);
          setStatus("failed");
        }}
      />
    </>
  );
};

type NextImageProps = Parameters<typeof Image>[0];

interface LoadingImageProps extends NextImageProps {}
