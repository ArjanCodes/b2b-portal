"use client";
import { useAtomValue } from "jotai";
import { useParams } from "next/navigation";
import { useFormContext } from "react-hook-form";
import type { z } from "zod";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { config } from "@/config";
import { discountInfoAtom } from "@/features/orders/atoms";
import type { createOrderActionSchema } from "@/features/orders/schema";
import { OrderQuantity } from "./order-quantity";
import { PromoCode } from "./promo-code";

type OrderFormInput = z.infer<typeof createOrderActionSchema>;

type Props = {
  stripeProductId: string;
  handleCreateOrder: (input: OrderFormInput) => Promise<unknown>;
  customerId: string;
};

export const OrderForm = (props: Props) => {
  const { handleCreateOrder, customerId } = props;
  const { discountType } = useAtomValue(discountInfoAtom);

  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();
  const params = useParams();

  async function onSubmit(values: z.infer<typeof createOrderActionSchema>) {
    await handleCreateOrder(values);
  }

  return (
    <form
      id="create-order-form"
      onSubmit={form.handleSubmit(onSubmit)}
      className="grid gap-8"
    >
      <div className="grid gap-4">
        <OrderQuantity discountType={discountType || "none"} />
        {config.featureFlags.promoCodeEnabled ? (
          <PromoCode customerId={customerId} />
        ) : null}
        <FormField
          control={form.control}
          name="reference"
          render={({ field }) => (
            <FormItem
              id={
                params.courseId === config.onboarding.courseId
                  ? "order-step5"
                  : `purchase_${params.courseId}`
              }
            >
              <FormLabel>Reference</FormLabel>
              <FormControl>
                <Input placeholder="A reference or PO number" {...field} />
              </FormControl>
              <FormDescription>
                The reference will appear on your invoice. You can leave this
                blank.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </form>
  );
};
