"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, UserPlus } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { RowAction } from "@/components/admin/row-action";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { adminAssignSeatAction } from "@/features/seats/actions";
import { assignSeatSchema } from "@/features/seats/schema";
import { type AssignOutcome, assignSummary, pluralizeSeats } from "./selection";
import type { SeatRow } from "./table";

const learnerSchema = assignSeatSchema.pick({ name: true, email: true });

type Props = {
  seats: Pick<SeatRow, "id" | "courseId">[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAssigned?: () => void;
};

export const AssignSeatDialog = (props: Props) => {
  const { seats, open, onOpenChange, onAssigned } = props;
  const formId = useId();
  const isBulk = seats.length > 1;

  const [isPending, setIsPending] = useState(false);
  const { executeAsync } = useAction(adminAssignSeatAction);

  const form = useForm({
    resolver: zodResolver(learnerSchema),
    defaultValues: { name: "", email: "" },
  });

  const onSubmit = form.handleSubmit(async ({ name, email }) => {
    setIsPending(true);

    const outcomes: AssignOutcome[] = [];
    let lastError: string | undefined;

    for (const seat of seats) {
      const result = await executeAsync({
        seatId: seat.id,
        courseId: seat.courseId,
        name,
        email,
      });

      if (result?.data) {
        outcomes.push("assigned");
      } else {
        lastError =
          typeof result?.serverError === "string"
            ? result.serverError
            : undefined;
        outcomes.push(
          lastError === "Seat already assigned" ? "skipped" : "failed",
        );
      }
    }

    setIsPending(false);

    const assigned = outcomes.filter((outcome) => outcome === "assigned");

    if (!isBulk) {
      if (assigned.length === 0) {
        toast.error(lastError ?? "An error occurred while assigning the seat");
        return;
      }

      toast.success("Seat assigned successfully");
    } else if (assigned.length === outcomes.length) {
      toast.success(assignSummary(outcomes));
    } else if (assigned.length === 0) {
      toast.error(assignSummary(outcomes));
    } else {
      toast.warning(assignSummary(outcomes));
    }

    form.reset();
    onOpenChange(false);
    onAssigned?.();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isBulk ? `Assign ${pluralizeSeats(seats.length)}` : "Assign seat"}
          </DialogTitle>
          <DialogDescription>
            {isBulk
              ? `Assign ${pluralizeSeats(seats.length)} to one learner by providing their name and email address.`
              : "Assign a seat to a user by providing their name and email address."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={onSubmit}
            className="space-y-4"
            id={formId}
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="John Doe" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email address</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="info@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={isPending}>
            {isPending ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            {isBulk ? `Assign ${pluralizeSeats(seats.length)}` : "Assign seat"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export const AssignSeat = (props: { seat: SeatRow }) => {
  const { seat } = props;
  const [open, setOpen] = useState(false);

  return (
    <>
      <RowAction
        icon={UserPlus}
        label="Assign"
        ariaLabel={`Assign seat for ${seat.courseName}`}
        onClick={() => setOpen(true)}
      />
      <AssignSeatDialog seats={[seat]} open={open} onOpenChange={setOpen} />
    </>
  );
};
