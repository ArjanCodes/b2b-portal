"use client";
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
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import Stripe from "stripe";
import { z } from "zod";
import { updateBillingAddressAction } from "./action";
import { updateBillingAddressSchema } from "./validation";

type Props = {
  stripeCustomerId: string;
  billingAddress: Stripe.Address;
};

export const UpdateBillingForm = (props: Props) => {
  const { stripeCustomerId, billingAddress } = props;

  // @ts-ignore
  const boundUpdateBillingAddressAction = updateBillingAddressAction.bind(
    null,
    stripeCustomerId,
  );

  const { executeAsync, isExecuting } = useAction(
    boundUpdateBillingAddressAction,
    {
      onError: ({ error }) => {
        toast.error(
          error.fetchError ||
            error.serverError ||
            "Failed to update billing address",
        );
      },
      onSuccess: () => {
        toast.success("Billing address updated");
      },
      onSettled: ({ input }) => {
        form.reset(input);
      },
    },
  );

  const form = useForm<z.infer<typeof updateBillingAddressSchema>>({
    resolver: zodResolver(updateBillingAddressSchema),
    mode: "onChange",
    defaultValues: {
      line1: billingAddress.line1 as string,
      line2: billingAddress.line2 as string,
      city: billingAddress.city as string,
      state: billingAddress.state as string,
      postal_code: billingAddress.postal_code as string,
      country: billingAddress.country as string,
    },
  });

  async function onSubmit(values: z.infer<typeof updateBillingAddressSchema>) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <FormField
            control={form.control}
            name="line1"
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
            name="line2"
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
            name="city"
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
            name="state"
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
            name="postal_code"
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
            name="country"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Country</FormLabel>
                <FormControl>
                  <Input placeholder="Two letter country code" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button
          type="submit"
          disabled={
            isExecuting || !form.formState.isDirty || !form.formState.isValid
          }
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
