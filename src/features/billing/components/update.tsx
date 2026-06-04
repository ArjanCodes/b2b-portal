"use client";

import { updateBillingInformationAction } from "@/features/billing/actions";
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
import { updateBillingInformationSchema } from "@/features/billing/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Organization } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import Stripe from "stripe";
import { z } from "zod";
import { StatusIcon } from "./status-icon";

type Props = {
  organization: Organization;
  taxIdVerificationStatus?: Stripe.TaxId.Verification.Status | null;
};

export const UpdateBillingForm = (props: Props) => {
  const { organization, taxIdVerificationStatus } = props;

  const [taxIdVerified, setTaxIdVerified] = useState(
    taxIdVerificationStatus || null,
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
      stripeCustomerId: organization.stripeCustomerId ?? "",
      name: organization.name ?? "",
      billingEmail: organization.billingEmail ?? "",
      taxId: organization.taxId ?? "",
      address: {
        line1: organization.billingAddress?.line1 ?? "",
        line2: organization.billingAddress?.line2 ?? "",
        city: organization.billingAddress?.city ?? "",
        state: organization.billingAddress?.state ?? "",
        postal_code: organization.billingAddress?.postalCode ?? "",
        country: organization.billingAddress?.country ?? "",
      },
    },
  });

  async function onSubmit(
    values: z.infer<typeof updateBillingInformationSchema>,
  ) {
    await executeAsync(values);
  }

  const watchedTaxId = useWatch({ control: form.control, name: "taxId" });

  useEffect(() => {
    // When the user starts typing in the taxId field, we want to reset the verification status to null
    if (watchedTaxId !== organization.taxId) {
      setTaxIdVerified(null);
    }
  }, [watchedTaxId, organization.taxId]);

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
              name="billingEmail"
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
            name="taxId"
            render={({ field }) => (
              <FormItem id="billing-step3">
                <FormLabel>Tax ID</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input placeholder="Tax ID" {...field} />
                    <StatusIcon status={taxIdVerified} />
                  </div>
                </FormControl>

                <FormDescription
                  className={cn(
                    taxIdVerified === "verified" && "text-green-600",
                    taxIdVerified === "unverified" && "text-destructive",
                  )}
                >
                  {taxIdVerified === "unverified" &&
                    "Tax ID could not be verified. Please double-check the number."}
                  {taxIdVerified === "pending" &&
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
