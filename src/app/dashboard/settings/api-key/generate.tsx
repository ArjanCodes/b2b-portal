"use client";
import { Button } from "@/components/ui/button";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { generateApiKeyAction } from "../actions";
import ApiCredentialsDialog from "./dialog";

export const GenerateApiKey = () => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [appId, setAppId] = useState("");
  const [apiKey, setApiKey] = useState("");

  const router = useRouter();

  const { executeAsync, isExecuting } = useAction(generateApiKeyAction);

  const handleClickGenerate = async () => {
    // Add artificial delay to show the loading state
    const result = await executeAsync({});
    if (!result?.data || result?.serverError) {
      toast.error(result?.serverError);
      return;
    }

    setAppId(result.data?.appId);
    setApiKey(result.data?.apiKey);
    setDialogOpen(true);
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
