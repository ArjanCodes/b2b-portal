"use client";

import { adminCreateLearnerAction } from "@/features/learners/actions";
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
import { createLearnerSchema } from "@/features/learners/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

export const CreateLearner = () => {
  const { organizationId } = useParams<{
    organizationId: string;
  }>();

  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<z.infer<typeof createLearnerSchema>>({
    resolver: zodResolver(createLearnerSchema),
    defaultValues: {
      name: "",
      email: "",
      organizationId,
    },
  });

  const { executeAsync, isExecuting } = useAction(adminCreateLearnerAction, {
    onSuccess: () => {
      toast.success("Learner created successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError || "An error occurred while creating the learner",
      );
    },
  });

  async function onSubmit(values: z.infer<typeof createLearnerSchema>) {
    await executeAsync(values);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="mr-2 size-4" />
          Create learner
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create learner in organization</DialogTitle>
          <DialogDescription>
            Fill in the details below to create a new learner in the
            organization.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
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
            Submit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
