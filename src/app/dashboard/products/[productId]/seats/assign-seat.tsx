"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2Icon, UserRoundPlusIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { assignSeatAction } from "./action";

type Props = {
  productId: string;
};

export const AssignSeat = (props: Props) => {
  const { productId } = props;

  const boundAssignSeatAction = assignSeatAction.bind(null, productId);

  const { executeAsync, isExecuting } = useAction(boundAssignSeatAction, {
    onSuccess: () => {
      toast.success("Seat assigned successfully");
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to assign seat",
      );
      return Promise.reject();
    },
  });

  return (
    <form
      id="assign-seat-form"
      className="w-full"
      action={async (formData) => {
        await executeAsync(formData);
      }}
    >
      <div className="grid gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" placeholder="John Doe" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="info@example.com"
          />
        </div>
        <Button
          className="w-fit"
          type="submit"
          form="assign-seat-form"
          disabled={isExecuting}
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : (
            <UserRoundPlusIcon className="mr-2 size-4" />
          )}
          Assign seat
        </Button>
      </div>
    </form>
  );
};
