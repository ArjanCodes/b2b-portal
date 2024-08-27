"use client";
import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { generateApiKeyAction } from "../../../../actions/organization/api-key";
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
      toast.error(
        error.fetchError || error.serverError || "Failed to generate API Key",
      );
      return Promise.reject();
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
        onClick={handleClickGenerate}
        disabled={isExecuting || apiKey !== ""}
      >
        {isExecuting ? (
          <Loader2Icon className="mr-2 size-4 animate-spin" />
        ) : null}
        Generate API Key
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
