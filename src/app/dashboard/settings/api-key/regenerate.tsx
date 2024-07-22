"use client";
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
import { RotateCw } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { regenerateApiKeyAction } from "../actions";
import ApiCredentialsDialog from "./dialog";

type Props = {};

export const RegenerateApiKey = (props: Props) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");

  const { executeAsync, isExecuting } = useAction(regenerateApiKeyAction);

  const handleClickGenerate = async () => {
    const result = await executeAsync({});
    if (!result?.data || result?.serverError) {
      toast.error(result?.serverError);
      return;
    }

    setApiKey(result.data?.apiKey);
    setDialogOpen(true);
  };

  const handleClose = async () => {
    setDialogOpen(false);
  };

  return (
    <div>
      <TooltipProvider>
        <Tooltip>
          <AlertDialog>
            <TooltipTrigger asChild>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="icon">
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
        apiKey={apiKey}
      />
    </div>
  );
};
