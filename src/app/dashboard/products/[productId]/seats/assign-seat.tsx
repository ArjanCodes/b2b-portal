"use client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2Icon, UserRoundPlusIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { assignSeatAction } from "./action";

type Props = {
  productId: string;
};

export const AssignSeat = (props: Props) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { productId } = props;

  const boundAssignSeatAction = assignSeatAction.bind(null, productId);

  const { executeAsync, isExecuting } = useAction(boundAssignSeatAction, {
    onSuccess: () => {
      toast.success("Seat assigned successfully");
      setIsDialogOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to assign seat",
      );
      return Promise.reject();
    },
  });

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button className="w-fit">
          <UserRoundPlusIcon className="mr-2 size-4" />
          Assign seat
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Assign a seat</DialogTitle>
          <DialogDescription>
            Please enter the name and email of the user you want to assign a
            seat to. The user will receive an email notification.
          </DialogDescription>
        </DialogHeader>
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
          </div>
        </form>
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => setIsDialogOpen(false)}
            disabled={isExecuting}
          >
            Close
          </Button>
          <Button type="submit" form="assign-seat-form" disabled={isExecuting}>
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
