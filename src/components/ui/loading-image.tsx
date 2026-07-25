"use client";
import Image from "next/image";
import type React from "react";
import { useReducer } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "./skeleton";

/**
 * This component is a drop-in replacement for next/image that shows a placeholder image while the image is loading.
 *
 * *GitHub Issue: Placeholder of next/image is still visible after the image is loaded*\
 * https://github.com/vercel/next.js/issues/53329
 */

export const LoadingImage: React.FC<LoadingImageProps> = ({ ...props }) => {
  const [isLoading, stopLoading] = useReducer(
    (_: boolean, ev: React.SyntheticEvent<HTMLImageElement>) => {
      props.onLoad?.(ev);
      return false;
    },
    true,
  );

  return (
    <>
      {isLoading && (
        <Skeleton
          style={{
            aspectRatio: `${props.width}/${props.height}`,
          }}
          className={props.className}
        />
      )}
      <Image
        {...props}
        loading="eager"
        alt={props.alt}
        className={cn(props.className, isLoading && "invisible absolute")}
        placeholder={undefined}
        onLoad={stopLoading}
      />
    </>
  );
};

type NextImageProps = Parameters<typeof Image>[0];

interface LoadingImageProps extends NextImageProps {}
