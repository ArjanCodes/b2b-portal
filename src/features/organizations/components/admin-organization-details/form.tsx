"use client";

import { adminUpdateOrganizationAction } from "@/features/organizations/actions/admin";
import { AutosizeTextarea } from "@/components/ui/autosize-textarea";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { adminUpdateOrganizationSchema } from "@/features/organizations/schema";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  InvoiceFinalizationPolicy,
  Organization,
  SeatAccessPolicy,
} from "@prisma/client";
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

  const form = useForm<z.infer<typeof adminUpdateOrganizationSchema>>({
    resolver: zodResolver(adminUpdateOrganizationSchema),
    defaultValues: {
      organizationId: organization.id,
      active: organization.active,
      name: organization.name,
      billingEmail: organization.billingEmail || "",
      stripeCustomerId: organization?.stripeCustomerId || "",
      seatAccessPolicy: organization.seatAccessPolicy || "INVOICE_FINALIZED",
      invoiceFinalizationPolicy:
        organization.invoiceFinalizationPolicy || "MANUAL",
      paymentTermDays: organization.paymentTermDays || 30,
      billingAddress: organization.billingAddress || {
        line1: "",
        line2: "",
        city: "",
        postalCode: "",
        state: "",
        country: "",
      },
      taxId: organization?.taxId || "",
      discountPercentage: organization?.discountPercentage || undefined,
      notes: organization?.notes || "",
    },
  });

  const { executeAsync, isExecuting } = useAction(
    adminUpdateOrganizationAction,
    {
      onSuccess: () => {
        toast.success("Organization updated successfully");
      },
      onError: ({ error }) => {
        toast.error(
          error.serverError ||
            "An error occurred while creating the organization",
        );
      },
    },
  );

  async function onSubmit(
    values: z.infer<typeof adminUpdateOrganizationSchema>,
  ) {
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
          name="billingEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Billing email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="billing@company.com"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="seatAccessPolicy"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Seat access policy</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a policy" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {Object.values(SeatAccessPolicy).map((policy) => (
                    <SelectItem key={policy} value={policy}>
                      {policy
                        .replace(/_/g, " ")
                        .toLowerCase()
                        .replace(/\b\w/g, (char) => char.toUpperCase())}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                The policy that determines when the seat fulfillment will be
                done. Default is when the invoice is created.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="invoiceFinalizationPolicy"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Invoice finalization policy</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a policy" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {Object.values(InvoiceFinalizationPolicy).map((policy) => (
                    <SelectItem key={policy} value={policy}>
                      {policy
                        .replace(/_/g, " ")
                        .toLowerCase()
                        .replace(/\b\w/g, (char) => char.toUpperCase())}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                The policy that determines when the seat fulfillment will be
                done. Default is when the invoice is created.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="paymentTermDays"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Payment term days</FormLabel>
              <FormControl>
                <Input type="number" min={1} max={100} {...field} />
              </FormControl>
              <FormDescription>
                The number of days before the invoice is due. Default is 30
                days.
              </FormDescription>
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
                  href={`https://dashboard.stripe.com/${process.env.NEXT_PUBLIC_STRIPE_ACCOUNT_ID}/customers/${field.value}`}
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
        <FormField
          control={form.control}
          name="taxId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tax ID</FormLabel>
              <FormControl>
                <Input placeholder="Tax ID" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="discountPercentage"
          render={({ field }) => {
            return (
              <FormItem>
                <FormLabel>Discount Percentage</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step={0.01}
                    placeholder="Discount percentage"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  Optional discount percentage to be applied to all invoices for
                  this organization. Leave empty if no discount is to be
                  applied.
                </FormDescription>
                <FormMessage />
              </FormItem>
            );
          }}
        />

        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => {
            return (
              <FormItem>
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <AutosizeTextarea
                    placeholder="Remarks about the organization"
                    className="resize-none"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            );
          }}
        />
        <div className="py-4">
          <Separator />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <h3 className="text-base font-medium">Billing Address</h3>
          </div>
          <FormField
            control={form.control}
            name="billingAddress.country"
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
          <FormField
            control={form.control}
            name="billingAddress.state"
            render={({ field }) => (
              <FormItem>
                <FormLabel>State</FormLabel>
                <FormControl>
                  <Input
                    placeholder="State"
                    {...field}
                    value={field.value || ""}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="billingAddress.city"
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
            name="billingAddress.postalCode"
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
          <div className="lg:col-span-2">
            <FormField
              control={form.control}
              name="billingAddress.line1"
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
          </div>
          <div className="lg:col-span-2">
            <FormField
              control={form.control}
              name="billingAddress.line2"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address Line 2</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Address line 2"
                      {...field}
                      value={field.value || ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="py-4">
          <Separator />
        </div>

        <FormField
          control={form.control}
          name="active"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
              <div className="space-y-0.5">
                <FormLabel>Active</FormLabel>
                <FormDescription>
                  Whether the organization is active or not.
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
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
