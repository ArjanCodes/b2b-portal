"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { bulkSeatAssignmentAction } from "./action";

type Props = {
  productId: string;
};

export const FileUploadInput = (props: Props) => {
  const { productId } = props;

  // @ts-expect-error
  const boundBulkSeatAssignmentAction = bulkSeatAssignmentAction.bind(
    null,
    productId,
  );
  const { execute, status } = useAction(boundBulkSeatAssignmentAction);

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
          <Loader2Icon className="mr-2 size-4 animate-spin" />
        ) : null}
        Submit
      </Button>
    </form>
  );
};
