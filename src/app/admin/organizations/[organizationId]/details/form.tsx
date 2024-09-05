"use client";

import { updateOrganizationAction } from "@/actions/admin/organizations";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { updateOrganizationSchema } from "@/validations/admin/organizations";
import { zodResolver } from "@hookform/resolvers/zod";
import { Organization } from "@prisma/client";
import { InfoIcon, Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

type Props = {
  organization: Organization;
};

export const UpdateOrganization = (props: Props) => {
  const { organization } = props;

  const form = useForm<z.infer<typeof updateOrganizationSchema>>({
    resolver: zodResolver(updateOrganizationSchema),
    defaultValues: {
      organizationId: organization.id,
      name: organization.name,
      stripeCustomerId: organization?.stripeCustomerId || "",
    },
  });

  const { executeAsync, isExecuting } = useAction(updateOrganizationAction, {
    onSuccess: () => {
      toast.success("Organization updated successfully");
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError ||
          error.serverError ||
          "An error occurred while creating the organization",
      );
    },
  });

  async function onSubmit(values: z.infer<typeof updateOrganizationSchema>) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        id="add-org"
      >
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
          name="stripeCustomerId"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="inline-flex items-center">
                <Link
                  href={`https://dashboard.stripe.com/customers/${field.value}`}
                  className="hover:underline"
                  target="_blank"
                >
                  Stripe customer ID
                </Link>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Link
                        href={`https://stripe.com/docs/api/customers`}
                        target="_blank"
                      >
                        <InfoIcon className="ml-1 size-3" />
                      </Link>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Click here to view the customer in the Stripe.</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </FormLabel>
              <FormControl>
                <Input placeholder="cus_xxxxxxxxxxxxxx" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit" disabled={isExecuting}>
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save
        </Button>
      </form>
    </Form>
  );
};
