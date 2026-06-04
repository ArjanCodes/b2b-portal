"use client";

import { adminAssignSeatAction } from "@/features/seats/actions";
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { assignSeatSchema } from "@/features/seats/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { Loader2Icon, UserPlus2Icon } from "lucide-react";
import { useState } from "react";

type Props = {
  seatId: string;
  courseId: string;
};

export const AssignSeat = (props: Props) => {
  const { seatId, courseId } = props;

  const [isOpen, setIsOpen] = useState(false);

  const { form, onSubmit, isExecuting } = useActionForm(
    assignSeatSchema,
    adminAssignSeatAction,
    {
      defaultValues: { name: "", email: "", seatId, courseId },
      successMessage: "Seat assigned successfully",
      errorMessage: "An error occurred while assigning the seat",
      onSuccess: () => setIsOpen(false),
    },
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="icon" variant="outline">
          <UserPlus2Icon className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Assign seat</DialogTitle>
          <DialogDescription>
            Assign a seat to a user by providing their name and email address.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={onSubmit}
            className="space-y-4"
            id="create-user"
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
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-user" disabled={isExecuting}>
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
