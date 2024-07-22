"use client";
import { Button } from "@/components/ui/button";
import { Loader2Icon, Trash2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { deleteApiKeyAction } from "../actions";

export const DeleteApiKey = () => {
  const { isExecuting, execute } = useAction(deleteApiKeyAction);

  return (
    <Button
      variant="destructive"
      className="w-full"
      onClick={() => {
        execute({});
      }}
      disabled={isExecuting}
    >
      {isExecuting ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : (
        <Trash2Icon className="mr-2 size-4" />
      )}
      Delete API Key
    </Button>
  );
};
