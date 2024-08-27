"use client";

import { bulkSeatAssignmentAction } from "@/actions/seats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

type Props = {
  productId: string;
};

export const BulkAssign = (props: Props) => {
  const { productId } = props;

  const boundBulkSeatAssignmentAction = bulkSeatAssignmentAction.bind(
    null,
    productId,
  );
  const { execute, isExecuting } = useAction(boundBulkSeatAssignmentAction, {
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to assign seats",
      );
    },
    onSuccess: () => {
      toast.success("Seats assigned successfully");
    },
  });

  return (
    <form action={execute} className="flex gap-2">
      <Input
        type="file"
        name="bulkUpload"
        accept=".xlsx,.csv"
        className="w-fit"
        required
      />
      <Button type="submit" disabled={isExecuting}>
        {isExecuting ? (
          <Loader2Icon className="mr-2 size-4 animate-spin" />
        ) : null}
        Submit
      </Button>
    </form>
  );
};
