"use client";
import { Currency } from "@prisma/client";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { signupAction } from "@/features/auth/actions";
import { signupSchema } from "@/features/auth/schema";
import { CurrencyLabel } from "@/features/organizations/components/currency-label";
import { currencyForCountry } from "@/features/organizations/currency";
import { CURRENCY_ORDER } from "@/features/organizations/labels";
import { useActionForm } from "@/hooks/use-action-form";
import { euCountries } from "@/lib/helpers/country";

const SignupForm = () => {
  const [currencyTouched, setCurrencyTouched] = useState(false);
  const { form, onSubmit, isExecuting } = useActionForm(
    signupSchema,
    signupAction,
    {
      mode: "onBlur",
      defaultValues: {
        name: "",
        email: "",
        organizationName: "",
        password: "",
        taxId: "",
        currency: Currency.eur,
        billingAddress: {
          line1: "",
          line2: "",
          city: "",
          state: "",
          postalCode: "",
          country: "",
        },
      },
      successMessage:
        "Successfully signed up! Your account is under review. You will receive an email once your account is approved.",
      errorMessage: "Failed to signup",
      onSettled: ({ input, form }) => form.reset(input),
    },
  );

  const country = useWatch({
    control: form.control,
    name: "billingAddress.country",
  });
  return (
    <Form {...form}>
      <form noValidate onSubmit={onSubmit} className="space-y-8">
        <div className="space-y-6">
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full name</FormLabel>
                    <FormControl>
                      <Input placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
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

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" {...field} />
                  </FormControl>
                  <FormDescription>At least 6 characters.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="lg:col-span-2">
              <h2 className="text-sm font-medium leading-none">
                Billing address
              </h2>
            </div>
            <FormField
              control={form.control}
              name="billingAddress.country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Country</FormLabel>
                  <FormControl>
                    <CountryDropdown
                      value={field.value}
                      onChange={(country) => {
                        field.onChange(country);
                        if (!currencyTouched) {
                          form.setValue(
                            "currency",
                            currencyForCountry(country),
                          );
                        }
                      }}
                      placeholder="Select a country"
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
                  <FormLabel>State (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="State" {...field} />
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
                  <FormLabel>Postal code</FormLabel>
                  <FormControl>
                    <Input placeholder="Postal code" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="billingAddress.line1"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Address line 1</FormLabel>
                  <FormControl>
                    <Input placeholder="Address line 1" {...field} />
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
                  <FormLabel>Address line 2 (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Address line 2" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <FormField
              control={form.control}
              name="organizationName"
              render={({ field }) => (
                <FormItem className="lg:col-span-2">
                  <FormLabel>Business name</FormLabel>
                  <FormControl>
                    <Input placeholder="Acme Inc" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="taxId"
              disabled={!!country && !euCountries.includes(country)}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>VAT ID</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. NL123456789B01" {...field} />
                  </FormControl>
                  <FormDescription>
                    EU businesses only, leave empty otherwise
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="currency"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billing currency</FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={(currency: Currency) => {
                      setCurrencyTouched(true);
                      field.onChange(currency);
                    }}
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
                  <FormDescription>
                    Used for prices, quotes, and invoices.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <Button type="submit" disabled={isExecuting} className="w-full">
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : null}
          Sign up
        </Button>
      </form>
    </Form>
  );
};

export default SignupForm;
