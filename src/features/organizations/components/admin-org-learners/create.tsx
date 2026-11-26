"use client";

import { Loader2Icon, UserPlus } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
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
import { adminCreateLearnerAction } from "@/features/learners/actions";
import { createLearnerSchema } from "@/features/learners/schema";
import { useActionForm } from "@/hooks/use-action-form";

export const CreateLearner = () => {
  const { organizationId } = useParams<{
    organizationId: string;
  }>();

  const [isOpen, setIsOpen] = useState(false);

  const { form, onSubmit, isExecuting } = useActionForm(
    createLearnerSchema,
    adminCreateLearnerAction,
    {
      defaultValues: { name: "", email: "", organizationId },
      successMessage: "Learner added",
      errorMessage: "The learner could not be added",
      onSuccess: () => {
        setIsOpen(false);
        form.reset();
      },
    },
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus className="mr-2 size-4" />
          Add learner
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add learner</DialogTitle>
          <DialogDescription>
            They can hold a seat once added. Assign courses from the Seats page.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={onSubmit}
            className="space-y-4"
            id="create-learner"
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
          <Button type="submit" form="create-learner" disabled={isExecuting}>
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Add learner
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
