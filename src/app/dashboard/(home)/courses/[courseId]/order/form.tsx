"use client";
import { Button } from "@/components/ui/button";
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
import { createOrderActionSchema } from "@/validations/order";
import { Minus, Plus } from "lucide-react";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { z } from "zod";
import { DiscountHoverCard } from "./discount-card";
import { PromoCode } from "./promo-code";

type OrderFormInput = z.infer<typeof createOrderActionSchema>;

type Props = {
  stripeProductId: string;
  createOrder: (input: OrderFormInput) => Promise<unknown>;
  organizationDiscountPercentage?: number | null;
  discountType?: "none" | "organization" | "volume" | "promo";
  customerId: string;
  onPromoCodeValidated: (discount: number | null) => void;
};

export const OrderForm = (props: Props) => {
  const {
    createOrder,
    organizationDiscountPercentage,
    discountType,
    customerId,
    onPromoCodeValidated,
  } = props;
  const [isCustom, setIsCustom] = useState(false);

  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const searchParams = useSearchParams();

  const handleQuantityChange = (value: number) => {
    form.setValue("quantity", value);
    setIsCustom(false);
  };

  const handleCustomQuantity = () => {
    setIsCustom(true);
  };

  const incrementQuantity = () => {
    const currentValue = form.getValues("quantity");
    form.setValue("quantity", Math.min(currentValue + 1, 100));
  };

  const decrementQuantity = () => {
    const currentValue = form.getValues("quantity");
    form.setValue("quantity", Math.max(currentValue - 1, 1));
  };

  async function onSubmit(values: z.infer<typeof createOrderActionSchema>) {
    await createOrder(values);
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
        <FormField
          control={form.control}
          name="quantity"
          render={({ field }) => (
            <FormItem
              id={
                params.courseId === "66951fb942a33dd06c85e346"
                  ? "order-step4"
                  : `purchase_${params.courseId}`
              }
              className="w-fit"
            >
              <FormLabel>Quantity</FormLabel>
              <div className="flex items-center space-x-2">
                {[2, 5, 10, 25, 50].map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="icon"
                    variant={
                      !isCustom && field.value === value ? "default" : "outline"
                    }
                    onClick={() => handleQuantityChange(value)}
                  >
                    {value}
                  </Button>
                ))}

                <Button
                  type="button"
                  variant={isCustom ? "default" : "outline"}
                  onClick={handleCustomQuantity}
                >
                  Custom
                </Button>
              </div>
              {isCustom ? (
                <div className="mt-2 flex items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={decrementQuantity}
                    className="mr-2"
                  >
                    <Minus className="size-4" />
                  </Button>
                  <FormControl>
                    <Input
                      placeholder="Quantity"
                      type="number"
                      min={1}
                      max={100}
                      className="w-36 text-center [appearance:textfield] focus-visible:ring-primary [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      {...field}
                    />
                  </FormControl>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={incrementQuantity}
                    className="ml-2"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              ) : null}
              <div className="text-[0.8rem] text-muted-foreground">
                <DiscountHoverCard
                  organizationDiscountPercentage={
                    organizationDiscountPercentage
                  }
                  currentDiscountType={discountType}
                />
              </div>
              <FormMessage />
            </FormItem>
          )}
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
