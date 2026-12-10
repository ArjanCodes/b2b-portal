"use client";

import { Loader2Icon, Pencil } from "lucide-react";
import { useState } from "react";
import { useFormState } from "react-hook-form";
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
import { adminUpdateUserAction } from "@/features/organizations/actions/admin";
import { adminUpdateUserSchema } from "@/features/organizations/schema";
import { useActionForm } from "@/hooks/use-action-form";

type Props = {
  organizationId: string;
  kind: "user" | "invitation";
  id: string;
  name: string;
  email: string;
};

export const EditUser = (props: Props) => {
  const { organizationId, kind, id, name, email } = props;
  const person = name || email;
  const formId = `edit-user-${id}`;

  const [isOpen, setIsOpen] = useState(false);

  const defaultValues = { organizationId, kind, id, name, email };

  const { form, onSubmit, isExecuting } = useActionForm(
    adminUpdateUserSchema,
    adminUpdateUserAction,
    {
      defaultValues,
      errorMessage: "An error occurred while updating the user",
      onSuccess: ({ data, input }) => {
        toast.success(
          data?.invitationResent
            ? `Invite sent to ${input.email.toLowerCase()}`
            : "User updated",
        );
        setIsOpen(false);
      },
    },
  );

  const open = () => {
    form.reset(defaultValues);
    setIsOpen(true);
  };

  const { isDirty } = useFormState({ control: form.control });
  return (
    <>
      <RowAction
        icon={Pencil}
        label="Edit"
        ariaLabel={`Edit ${person}`}
        onClick={open}
      />
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit user</DialogTitle>
            <DialogDescription>
              {kind === "user"
                ? "Changing the email changes the address they sign in with."
                : "Changing the email sends a new invite to the new address."}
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
            <Button variant="ghost" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form={formId}
              disabled={!isDirty || isExecuting}
            >
              {isExecuting ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
