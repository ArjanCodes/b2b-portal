"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { readFileAction } from "./action";

export const FileUploadInput = () => {
  const { execute, status } = useAction(readFileAction);

  return (
    <form action={execute} className="flex gap-2">
      <Input
        type="file"
        name="bulkUpload"
        accept=".xlsx,.csv"
        className="w-fit"
        required
      />
      <Button type="submit" disabled={status === "executing"}>
        {status === "executing" ? (
          <Loader2Icon className="animate-spin size-4 mr-2" />
        ) : null}
        Submit
      </Button>
    </form>
  );
};
