"use client";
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
import { DiscountType } from "@/lib/discount";
import { createOrderActionSchema } from "@/validations/order";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useFormContext } from "react-hook-form";
import { z } from "zod";
import { OrderQuantity } from "./order-quantity";
import { PromoCode } from "./promo-code";

type OrderFormInput = z.infer<typeof createOrderActionSchema>;

type Props = {
  stripeProductId: string;
  handleCreateOrder: (input: OrderFormInput) => Promise<unknown>;
  organizationDiscount?: number | null;
  discountType?: DiscountType;
  customerId: string;
  onPromoCodeValidated: (discount: number) => void;
};

export const OrderForm = (props: Props) => {
  const {
    handleCreateOrder,
    organizationDiscount,
    discountType,
    customerId,
    onPromoCodeValidated,
  } = props;

  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const searchParams = useSearchParams();

  async function onSubmit(values: z.infer<typeof createOrderActionSchema>) {
    await handleCreateOrder(values);
  }

  async function onChange(values: z.infer<typeof createOrderActionSchema>) {
    const { quantity } = values;
    const search = new URLSearchParams(searchParams);
    search.set("qty", quantity.toString());
    router.replace(pathname + "?" + search.toString());
  }

  return (
    <form
      id="create-order-form"
      onSubmit={form.handleSubmit(onSubmit)}
      onChange={form.handleSubmit(onChange)}
      className="grid gap-8"
    >
      <div className="grid gap-4">
        <OrderQuantity
          organizationDiscount={organizationDiscount || 0}
          discountType={discountType || "none"}
        />
        {config.featureFlags.promoCodeEnabled ? (
          <PromoCode
            customerId={customerId}
            onPromoCodeValidated={onPromoCodeValidated}
          />
        ) : null}
        <FormField
          control={form.control}
          name="reference"
          render={({ field }) => (
            <FormItem
              id={
                params.courseId === "66951fb942a33dd06c85e346"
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
