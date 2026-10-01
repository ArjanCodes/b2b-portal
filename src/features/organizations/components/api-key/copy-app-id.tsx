"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { useCopyToClipboard } from "@/hooks/copy-to-clipboard";

export const CopyAppId = (props: { appId: string }) => {
  const { isCopied, copyToClipboard } = useCopyToClipboard();

  return (
    <RowAction
      icon={isCopied ? CheckIcon : CopyIcon}
      label="Copy"
      ariaLabel="Copy app id"
      onClick={() => {
        copyToClipboard(props.appId);
        toast.success("Copied to clipboard");
      }}
    />
  );
};
