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

  // @ts-ignore
  const boundAssignSeatAction = assignSeatAction.bind(null, productId);

  const { executeAsync, status } = useAction(boundAssignSeatAction);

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
            const result = await executeAsync(formData);
            if (result?.serverError) {
              toast.error(result?.serverError);
              return;
            } else {
              toast.success("Seat assigned successfully");
              setIsDialogOpen(false);
            }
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
            disabled={status === "executing"}
          >
            Close
          </Button>
          <Button
            type="submit"
            form="assign-seat-form"
            disabled={status === "executing"}
          >
            {status === "executing" ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
