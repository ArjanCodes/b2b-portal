"use client";

import { updateBillingInformationAction } from "@/actions/organization/billing";
import { Button } from "@/components/ui/button";
import { CountryDropdown } from "@/components/ui/country-dropdown";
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
import { cn } from "@/lib/utils";
import { updateBillingInformationSchema } from "@/validations/organization/billing";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import Stripe from "stripe";
import { z } from "zod";
import { StatusIcon } from "./status-icon";

type Props = {
  customer: Stripe.Customer | null;
};

export const UpdateBillingForm = (props: Props) => {
  const { customer } = props;

  const [taxIdVerificationStatus, setTaxIdVerificationStatus] =
    useState<Stripe.TaxId.Verification.Status | null>(
      customer?.tax_ids?.data[0]?.verification?.status || null,
    );

  const { executeAsync, isExecuting } = useAction(
    updateBillingInformationAction,
    {
      onError: ({ error }) => {
        toast.error(
          error.serverError || "Failed to update billing information",
        );
      },
      onSuccess: () => {
        toast.success("Billing information updated");
      },
      onSettled: ({ input }) => {
        form.reset(input);
      },
    },
  );

  const form = useForm<z.infer<typeof updateBillingInformationSchema>>({
    resolver: zodResolver(updateBillingInformationSchema),
    mode: "onChange",
    defaultValues: {
      stripeCustomerId: customer?.id as string,
      name: customer?.name as string,
      email: customer?.email as string,
      tax_id: customer?.tax_ids?.data[0]?.value as string,
      address: {
        line1: customer?.address?.line1 as string,
        line2: customer?.address?.line2 as string,
        city: customer?.address?.city as string,
        state: (customer?.address?.state as string) || "",
        postal_code: customer?.address?.postal_code as string,
        country: customer?.address?.country as string,
      },
    },
  });

  async function onSubmit(
    values: z.infer<typeof updateBillingInformationSchema>,
  ) {
    await executeAsync(values);
  }

  useEffect(() => {
    // When the user starts typing in the tax_id field, we want to reset the verification status to null
    if (form.formState.dirtyFields.tax_id) {
      setTaxIdVerificationStatus(null);
    }
  }, [form.formState.dirtyFields]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-8">
        <div className="grid grid-cols-1 gap-4">
          <div id="billing-step2" className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Business name</FormLabel>
                  <FormControl>
                    <Input placeholder="Business name" {...field} />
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
                  <FormLabel>Billing email</FormLabel>
                  <FormControl>
                    <Input placeholder="info@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                  <FormDescription>
                    This email will be used for invoicing.
                  </FormDescription>
                </FormItem>
              )}
            />
          </div>
          <FormField
            control={form.control}
            name="tax_id"
            render={({ field }) => (
              <FormItem id="billing-step3">
                <FormLabel>Tax ID</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input placeholder="Tax ID" {...field} />
                    <StatusIcon status={taxIdVerificationStatus} />
                  </div>
                </FormControl>

                <FormDescription
                  className={cn(
                    taxIdVerificationStatus === "verified" && "text-green-600",
                    taxIdVerificationStatus === "unverified" &&
                      "text-destructive",
                  )}
                >
                  {taxIdVerificationStatus === "unverified" &&
                    "Tax ID could not be verified. Please double-check the number."}
                  {taxIdVerificationStatus === "pending" &&
                    "Tax ID verification is pending."}
                </FormDescription>
              </FormItem>
            )}
          />
        </div>
        <div
          className="grid grid-cols-1 gap-4 lg:grid-cols-2"
          id="billing-step4"
        >
          <div className="grid gap-2 lg:col-span-2">
            <h3 className="text-base font-medium">Billing Address</h3>
            <p className="text-sm text-muted-foreground">
              The billing address associated with your organization.
            </p>
          </div>

          <FormField
            control={form.control}
            name="address.line1"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Address Line 1</FormLabel>
                <FormControl>
                  <Input placeholder="Address line 1" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address.line2"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Address Line 2</FormLabel>
                <FormControl>
                  <Input placeholder="Address line 2" {...field} />
                </FormControl>

                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address.city"
            render={({ field }) => (
              <FormItem>
                <FormLabel>City</FormLabel>
                <FormControl>
                  <Input placeholder="City" {...field} />
                </FormControl>

                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address.state"
            render={({ field }) => (
              <FormItem>
                <FormLabel>State</FormLabel>
                <FormControl>
                  <Input placeholder="State" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address.postal_code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Postal Code</FormLabel>
                <FormControl>
                  <Input placeholder="Postal code" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="address.country"
            render={({ field }) => {
              return (
                <FormItem>
                  <FormLabel>Country</FormLabel>
                  <CountryDropdown
                    defaultValue={field.value}
                    onChange={(country) => {
                      field.onChange(country.alpha2);
                    }}
                  />
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        </div>
        <Button
          type="submit"
          disabled={isExecuting || !form.formState.isDirty}
          className="w-fit"
          id="billing-step5"
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Save changes
        </Button>
      </form>
    </Form>
  );
};
