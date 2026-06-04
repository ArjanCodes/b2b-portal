"use client";

import { createOrganizationAction } from "@/features/organizations/actions/admin";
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { addOrganizationSchema } from "@/features/organizations/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

export const CreateOrganization = () => {
  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<z.infer<typeof addOrganizationSchema>>({
    resolver: zodResolver(addOrganizationSchema),
    defaultValues: {
      name: "",
      contactPerson: {
        name: "",
        email: "",
      },
    },
  });

  const { executeAsync, isExecuting } = useAction(createOrganizationAction, {
    onSuccess: () => {
      toast.success("Organization created successfully");
      setIsOpen(false);
    },
    onError: ({ error }) => {
      toast.error(
        error.serverError ||
          "An error occurred while creating the organization",
      );
    },
    onSettled: () => {
      form.reset();
    },
  });

  async function onSubmit(values: z.infer<typeof addOrganizationSchema>) {
    await executeAsync(values);
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon className="mr-2 size-4" />
          Create organization
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add an organization</DialogTitle>
          <DialogDescription>
            Fill in the form below to add a new organization
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-6"
            id="add-org"
          >
            {/* Organization Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Organization Details</h3>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Organization name</FormLabel>
                    <FormControl>
                      <Input placeholder="Acme Inc." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="billingEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Billing email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="billing@example.com"
                        type="email"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Email address for invoicing
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Contact Person Section */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Contact Person</h3>
              <FormField
                control={form.control}
                name="contactPerson.name"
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
                name="contactPerson.email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="john@example.com"
                        type="email"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Will be used as the admin account for this organization
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <Separator />

            {/* Optional Section */}

            <FormField
              control={form.control}
              name="stripeCustomerId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Stripe customer ID</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="cus_xxxxxxxxxxxxxx"
                      required={false}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                  <FormDescription>
                    If you leave this field empty, a new Stripe customer will be
                    created for the organization.
                  </FormDescription>
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form="add-org" disabled={isExecuting}>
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
