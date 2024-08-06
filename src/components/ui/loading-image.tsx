"use client";
import Image from "next/image";
import React, { useReducer } from "react";
import { Skeleton } from "./skeleton";

/**
 * This component is a drop-in replacement for next/image that shows a placeholder image while the image is loading.
 *
 * *GitHub Issue: Placeholder of next/image is still visible after the image is loaded*\
 * https://github.com/vercel/next.js/issues/53329
 */

export const LoadingImage: React.FC<LoadingImageProps> = ({ ...props }) => {
  const [isLoading, stopLoading] = useReducer<
    React.Reducer<boolean, React.SyntheticEvent<HTMLImageElement>>
  >((_, ev) => (props.onLoad?.(ev), false), true);

  return (
    <>
      {isLoading && (
        <Skeleton style={{ aspectRatio: `${props.width}/${props.height}` }} />
      )}
      <Image
        {...props}
        alt={props.alt}
        className={`${props.className} ${isLoading && "invisible absolute"}`}
        placeholder={undefined}
        onLoad={stopLoading}
      />
    </>
  );
};

export type NextImageProps = Parameters<typeof Image>[0];

export interface LoadingImageProps extends NextImageProps {}
