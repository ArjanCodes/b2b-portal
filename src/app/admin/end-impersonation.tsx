"use client";

import { Button } from "@/components/ui/button";
import { XCircle } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { endImpersonation } from "./action";

type Props = {};

export const EndImpersonation = (props: Props) => {
  const { executeAsync } = useAction(endImpersonation);

  const handleEndImpersonation = async () => {
    await executeAsync({});
  };

  return (
    <Button variant="outline" size="sm" onClick={handleEndImpersonation}>
      <XCircle className="mr-2 h-4 w-4" />
      End Impersonation
    </Button>
  );
};
