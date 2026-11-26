"use client";
import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

import { generateApiKeyAction } from "@/features/organizations/actions/api-keys";
import ApiCredentialsDialog from "./dialog";

export const GenerateApiKey = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [appId, setAppId] = useState("");
  const [apiKey, setApiKey] = useState("");

  const router = useRouter();

  const { executeAsync, isExecuting } = useAction(generateApiKeyAction, {
    onSuccess: ({ data }) => {
      setAppId(data?.appId || "");
      setApiKey(data?.apiKey || "");
      setDialogOpen(true);
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to generate API Key");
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
      <Button
        variant="outline"
        onClick={handleClickGenerate}
        disabled={isExecuting || apiKey !== ""}
      >
        {isExecuting ? (
          <Loader2Icon className="mr-2 size-4 animate-spin" />
        ) : null}
        Generate API key
      </Button>
      <ApiCredentialsDialog
        open={dialogOpen}
        apiKey={apiKey}
        appId={appId}
        handleClose={handleClose}
      />
    </div>
  );
};
