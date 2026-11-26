"use client";
import { Loader2Icon, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { regenerateApiKeyAction } from "@/features/organizations/actions/api-keys";
import ApiCredentialsDialog from "./dialog";

export const RegenerateApiKey = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [appId, setAppId] = useState("");
  const [apiKey, setApiKey] = useState("");

  const router = useRouter();

  const { executeAsync, isExecuting } = useAction(regenerateApiKeyAction, {
    onSuccess: ({ data }) => {
      setAppId(data?.appId || "");
      setApiKey(data?.apiKey || "");
      setDialogOpen(true);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to regenerate API credentials");
    },
  });

  const handleClickGenerate = async () => {
    await executeAsync();
  };

  const handleClose = async () => {
    router.refresh();
    setDialogOpen(false);
  };

  return (
    <div>
      <TooltipProvider>
        <Tooltip>
          <AlertDialog>
            <TooltipTrigger asChild>
              <AlertDialogTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Regenerate API credentials"
                >
                  <RotateCw className="size-4" />
                </Button>
              </AlertDialogTrigger>
            </TooltipTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Regenerate API Credentials</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to regenerate your API credentials? You
                  will not be able to use the old credentials anymore.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <Button asChild>
                  <AlertDialogAction onClick={handleClickGenerate}>
                    {isExecuting ? (
                      <Loader2Icon className="mr-2 size-4 animate-spin" />
                    ) : null}
                    Continue
                  </AlertDialogAction>
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <TooltipContent className="w-fit p-2">
            <p className="text-xs">Regenerate API credentials</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <ApiCredentialsDialog
        open={dialogOpen}
        handleClose={handleClose}
        appId={appId}
        apiKey={apiKey}
      />
    </div>
  );
};
