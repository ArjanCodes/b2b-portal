"use client";

import {
  InvoiceFinalizationPolicy,
  type Organization,
  SeatAccessPolicy,
} from "@prisma/client";
import { ExternalLink, Loader2Icon } from "lucide-react";
import { useFormState } from "react-hook-form";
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
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { adminUpdateOrganizationAction } from "@/features/organizations/actions/admin";
import { CurrencyLabel } from "@/features/organizations/components/currency-label";
import {
  CURRENCY_ORDER,
  INVOICE_FINALIZATION_LABELS,
  SEAT_ACCESS_LABELS,
} from "@/features/organizations/labels";
import { adminUpdateOrganizationSchema } from "@/features/organizations/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/utils";

type Props = {
  organization: Organization;
  stripeCustomerUrl: string | null;
};

const labelClassName = "text-meta font-medium";
const descriptionClassName = "text-xs text-muted-foreground";
const numberInputClassName =
  "rounded-lg [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

const Group = (props: {
  title: string;
  description?: string;
  first?: boolean;
  children: React.ReactNode;
}) => (
  <div
    className={cn(
      "grid grid-cols-1 gap-8 py-6 lg:grid-cols-[220px_minmax(0,1fr)]",
      props.first ? "pt-0" : "border-t",
    )}
  >
    <div>
      <h2 className="text-[15px] font-semibold">{props.title}</h2>
      {props.description ? (
        <p className="mt-1 text-meta text-muted-foreground">
          {props.description}
        </p>
      ) : null}
    </div>
    <div className="grid gap-3.5">{props.children}</div>
  </div>
);

const Pair = (props: { children: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
    {props.children}
  </div>
);

const Suffix = (props: { children: React.ReactNode }) => (
  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-meta text-muted-foreground">
    {props.children}
  </span>
);

export const UpdateOrganization = (props: Props) => {
  const { organization, stripeCustomerUrl } = props;

  const { form, onSubmit, isExecuting } = useActionForm(
    adminUpdateOrganizationSchema,
    adminUpdateOrganizationAction,
    {
      persistErrorToast: true,
      defaultValues: {
        organizationId: organization.id,
        name: organization.name,
        billingEmail: organization.billingEmail || "",
        stripeCustomerId: organization?.stripeCustomerId || "",
        seatAccessPolicy: organization.seatAccessPolicy || "INVOICE_FINALIZED",
        invoiceFinalizationPolicy:
          organization.invoiceFinalizationPolicy || "MANUAL",
        currency: organization.currency,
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
      successMessage: "Organization updated successfully",
      errorMessage: "An error occurred while updating the organization",
      onSuccess: ({ form }) => form.reset(form.getValues()),
    },
  );
  const { isDirty } = useFormState({ control: form.control });

  return (
    <>
      <PageHeader
        title="Details"
        description={`Contact, billing and policy settings for ${organization.name}. Changes apply to future quotes and invoices.`}
      />
      <Form {...form}>
        <section>
          <form noValidate id="org-details" onSubmit={onSubmit}>
            <Group first title="Organization">
              <Pair>
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Acme Inc."
                          className="rounded-lg"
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
                      <FormLabel className={labelClassName}>
                        Billing email
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="billing@company.com"
                          className="rounded-lg"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Pair>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={labelClassName}>Notes</FormLabel>
                    <FormControl>
                      <AutosizeTextarea
                        placeholder="Remarks about the organization, only visible to admins"
                        className="min-h-[68px] resize-none rounded-lg"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Group>

            <Group
              title="Billing address"
              description="Printed on quotes and invoices."
            >
              <Pair>
                <FormField
                  control={form.control}
                  name="billingAddress.country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>Country</FormLabel>
                      <FormControl>
                        <CountryDropdown
                          value={field.value}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="billingAddress.state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>
                        State or province
                      </FormLabel>
                      <FormControl>
                        <Input
                          className="rounded-lg"
                          {...field}
                          value={field.value || ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Pair>
              <Pair>
                <FormField
                  control={form.control}
                  name="billingAddress.city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>City</FormLabel>
                      <FormControl>
                        <Input className="rounded-lg" {...field} />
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
                      <FormLabel className={labelClassName}>
                        Postal code
                      </FormLabel>
                      <FormControl>
                        <Input className="rounded-lg" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Pair>
              <Pair>
                <FormField
                  control={form.control}
                  name="billingAddress.line1"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>
                        Address line 1
                      </FormLabel>
                      <FormControl>
                        <Input className="rounded-lg" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="billingAddress.line2"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>
                        Address line 2 (optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Floor, suite, building"
                          className="rounded-lg"
                          {...field}
                          value={field.value || ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Pair>
            </Group>

            <Group
              title="Billing"
              description="Customer record, tax and terms that apply to every new invoice."
            >
              <FormField
                control={form.control}
                name="stripeCustomerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className={labelClassName}>
                      Stripe customer ID
                    </FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input
                          placeholder="cus_xxxxxxxxxxxxxx"
                          className="rounded-lg"
                          {...field}
                        />
                      </FormControl>
                      {stripeCustomerUrl ? (
                        <Button
                          asChild
                          variant="outline"
                          size="icon"
                          className="shrink-0 rounded-lg"
                        >
                          <a
                            href={stripeCustomerUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Stripe customer ID"
                          >
                            <ExternalLink className="size-4" />
                          </a>
                        </Button>
                      ) : null}
                    </div>
                    <FormDescription className={descriptionClassName}>
                      Created automatically on activation. Change only when
                      merging duplicate customers.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Pair>
                <FormField
                  control={form.control}
                  name="taxId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>Tax ID</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Tax ID"
                          className="rounded-lg"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>Currency</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="rounded-lg">
                            <SelectValue placeholder="Select a currency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CURRENCY_ORDER.map((currency) => (
                            <SelectItem key={currency} value={currency}>
                              <CurrencyLabel currency={currency} />
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Pair>
              <Pair>
                <FormField
                  control={form.control}
                  name="discountPercentage"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>Discount</FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            step={0.01}
                            className={cn(numberInputClassName, "pr-9")}
                            {...field}
                          />
                        </FormControl>
                        <Suffix>%</Suffix>
                      </div>
                      <FormDescription className={descriptionClassName}>
                        Applied to every invoice. Leave empty for none.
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
                      <FormLabel className={labelClassName}>
                        Payment term
                      </FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input
                            type="number"
                            min={1}
                            max={100}
                            className={cn(numberInputClassName, "pr-14")}
                            {...field}
                          />
                        </FormControl>
                        <Suffix>days</Suffix>
                      </div>
                      <FormDescription className={descriptionClassName}>
                        Sets the due date on new invoices.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Pair>
            </Group>

            <Group
              title="Policies"
              description="How seats and invoices behave for this organization."
            >
              <Pair>
                <FormField
                  control={form.control}
                  name="seatAccessPolicy"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className={labelClassName}>
                        Seat access
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="rounded-lg">
                            <SelectValue placeholder="Select a policy" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.values(SeatAccessPolicy).map((policy) => (
                            <SelectItem key={policy} value={policy}>
                              {SEAT_ACCESS_LABELS[policy]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription className={descriptionClassName}>
                        When purchased seats become usable. Default is when the
                        invoice is created.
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
                      <FormLabel className={labelClassName}>
                        Invoice finalization
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger className="rounded-lg">
                            <SelectValue placeholder="Select a policy" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.values(InvoiceFinalizationPolicy).map(
                            (policy) => (
                              <SelectItem key={policy} value={policy}>
                                {INVOICE_FINALIZATION_LABELS[policy]}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                      <FormDescription className={descriptionClassName}>
                        Manual keeps new invoices as drafts until an admin
                        finalizes them in Stripe.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Pair>
            </Group>
          </form>
        </section>
        {isDirty ? (
          <div className="sticky bottom-0 z-10 -mx-5 -mb-5 flex items-center justify-between gap-3 border-t bg-background px-5 py-3 lg:-mx-10 lg:-mb-10 lg:px-10">
            <span className="flex items-center gap-2 text-meta text-muted-foreground">
              <span className="size-1.5 rounded-full bg-warning" />
              Unsaved changes
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                type="button"
                className="rounded-lg"
                onClick={() => form.reset()}
                disabled={isExecuting}
              >
                Discard
              </Button>
              <Button
                type="submit"
                form="org-details"
                className="rounded-lg"
                disabled={isExecuting}
              >
                {isExecuting ? (
                  <Loader2Icon className="mr-2 size-4 animate-spin" />
                ) : null}
                Save changes
              </Button>
            </div>
          </div>
        ) : null}
      </Form>
    </>
  );
};
