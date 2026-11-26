"use client";

import { useParams } from "next/navigation";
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
import { config } from "@/config";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { orderStepId } from "@/features/orders/components/step-id";
import { OrderQuantity } from "./order-quantity";
import { PromoCode } from "./promo-code";

export const CreateOrderForm = () => {
  const params = useParams();
  const { form, submit } = useOrderForm();

  return (
    <Form {...form}>
      <div className="mb-8">
        <form
          noValidate
          id="create-order-form"
          onSubmit={form.handleSubmit(submit)}
          className="grid max-w-160 gap-8"
        >
          <div className="grid gap-4">
            <OrderQuantity />
            {config.featureFlags.promoCodeEnabled ? <PromoCode /> : null}
            <FormField
              control={form.control}
              name="reference"
              render={({ field }) => (
                <FormItem
                  id={orderStepId(String(params.courseId), 5, "reference")}
                >
                  <FormLabel>Reference</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="A reference or PO number"
                      className="max-md:h-10"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    The reference will appear on your invoice. You can leave
                    this blank.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </form>
      </div>
    </Form>
  );
};
