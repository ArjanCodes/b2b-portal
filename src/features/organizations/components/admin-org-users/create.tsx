"use client";

import { Loader2Icon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { createUserAction } from "@/features/organizations/actions/admin";
import { createUserSchema } from "@/features/organizations/schema";
import { useActionForm } from "@/hooks/use-action-form";

type Props = {
  organizationId: string;
};

export const CreateUser = (props: Props) => {
  const { organizationId } = props;

  const [isOpen, setIsOpen] = useState(false);

  const { form, onSubmit, isExecuting } = useActionForm(
    createUserSchema,
    createUserAction,
    {
      defaultValues: { name: "", email: "", role: "ADMIN", organizationId },
      errorMessage: "An error occurred while adding the user",
      onSuccess: ({ input, form }) => {
        toast.success(`Invite sent to ${input.email}`);
        form.reset();
        setIsOpen(false);
      },
    },
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="size-4" />
          Add user
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>
            They receive an email invite to set up their account.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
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
            Add user
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
