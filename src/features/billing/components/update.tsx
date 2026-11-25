"use client";

import type { Organization } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { useState } from "react";
import { useWatch } from "react-hook-form";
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
import { updateBillingInformationAction } from "@/features/billing/actions";
import type { TaxIdVerificationStatus } from "@/features/billing/core";
import { updateBillingInformationSchema } from "@/features/billing/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/utils";
import { StatusIcon } from "./status-icon";

type Props = {
  organization: Organization;
  taxIdVerificationStatus?: TaxIdVerificationStatus | null;
  readOnly?: boolean;
};

export const UpdateBillingForm = (props: Props) => {
  const { organization, taxIdVerificationStatus, readOnly = false } = props;

  const [taxIdVerified, setTaxIdVerified] = useState(
    taxIdVerificationStatus || null,
  );

  const { form, onSubmit, isExecuting } = useActionForm(
    updateBillingInformationSchema,
    updateBillingInformationAction,
    {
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
      successMessage: "Billing information updated",
      errorMessage: "Failed to update billing information",
      onSettled: ({ input, form }) => form.reset(input),
    },
  );

  const watchedTaxId = useWatch({ control: form.control, name: "taxId" });

  // When the user starts typing in the taxId field, reset the verification
  // status to null. Tracking the previous value lets us adjust state during
  // render instead of in an effect.
  const [prevWatchedTaxId, setPrevWatchedTaxId] = useState(watchedTaxId);
  if (watchedTaxId !== prevWatchedTaxId) {
    setPrevWatchedTaxId(watchedTaxId);
    if (watchedTaxId !== organization.taxId) {
      setTaxIdVerified(null);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} className="grid gap-8">
        <div className="grid grid-cols-1 gap-4">
          <div id="billing-step2" className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Business name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Business name"
                      disabled={readOnly}
                      {...field}
                    />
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
                      placeholder="info@example.com"
                      disabled={readOnly}
                      {...field}
                    />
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
                    <Input
                      placeholder="Tax ID"
                      disabled={readOnly}
                      {...field}
                    />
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
                  <Input
                    placeholder="Address line 1"
                    disabled={readOnly}
                    {...field}
                  />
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
                  <Input
                    placeholder="Address line 2"
                    disabled={readOnly}
                    {...field}
                  />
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
                  <Input placeholder="City" disabled={readOnly} {...field} />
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
                  <Input placeholder="State" disabled={readOnly} {...field} />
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
                  <Input
                    placeholder="Postal code"
                    disabled={readOnly}
                    {...field}
                  />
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
                  <FormControl>
                    <CountryDropdown
                      value={field.value}
                      onChange={field.onChange}
                      disabled={readOnly}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        </div>
        {!readOnly ? (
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
        ) : null}
      </form>
    </Form>
  );
};
