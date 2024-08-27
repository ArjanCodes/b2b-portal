"use client";

import copy from "copy-to-clipboard";
import { useCallback, useState } from "react";

export const useCopyToClipboard = () => {
  const [isCopied, setIsCopied] = useState(false);

  const copyToClipboard = useCallback((text: string) => {
    copy(text);
    setIsCopied(true);

    setTimeout(() => {
      setIsCopied(false);
    }, 300);
  }, []);

  return { isCopied, copyToClipboard };
};
