import { SettingsIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "./button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

export const SettingsButton = () => {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button asChild variant="ghost" size="icon" className="rounded-full">
            <Link href="/dashboard/profile">
              <SettingsIcon className="block size-[1.125rem]" />
              <span className="sr-only">Settings</span>
            </Link>
          </Button>
        </TooltipTrigger>
        <TooltipContent className="mt-1">
          <p>Settings</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
