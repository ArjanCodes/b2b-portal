"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { toast } from "sonner";
import { useCopyToClipboard } from "@/hooks/copy-to-clipboard";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

type Props = {
  title: string;
  value: string;
  variant?: "icon" | "button";
};

export const CopyToClipboardButton = (props: Props) => {
  const { title, value, variant = "icon" } = props;

  const { isCopied, copyToClipboard } = useCopyToClipboard();

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            onClick={async () => {
              try {
                await copyToClipboard(value);
                toast.success("Copied to clipboard");
              } catch {
                toast.error("Couldn't copy. Select the text and copy it.");
              }
            }}
            size={variant === "icon" ? "icon" : "lg"}
            variant="outline"
          >
            {isCopied ? (
              <CheckIcon
                className={cn("size-4", variant === "icon" ? "" : "mr-2")}
              />
            ) : (
              <CopyIcon
                className={cn("size-4", variant === "icon" ? "" : "mr-2")}
              />
            )}
            <span className={variant === "icon" ? "sr-only" : ""}>{title}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent className="w-fit p-2">
          <p className="text-xs">{isCopied ? "Copied!" : title}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
