"use client";
import { useAtomValue, useSetAtom } from "jotai";
import { Minus, Plus } from "lucide-react";
import { useParams } from "next/navigation";
import { useFormContext } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { config } from "@/config";
import type { DiscountType } from "@/features/billing/discount";
import {
  organizationDiscountAtom,
  quantityAtom,
} from "@/features/orders/atoms";
import type { createOrderActionSchema } from "@/features/orders/schema";
import { DiscountHoverCard } from "./discount-card";

type Props = {
  discountType: DiscountType;
};

export const OrderQuantity = (props: Props) => {
  const { discountType } = props;
  const params = useParams();

  const setQuantity = useSetAtom(quantityAtom);

  const organizationDiscount = useAtomValue(organizationDiscountAtom);

  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();

  const handleQuantityChange = (value: number) => {
    form.setValue("quantity", value);
    setQuantity(value);
  };

  const incrementQuantity = () => {
    const currentValue = form.getValues("quantity");
    form.setValue("quantity", Math.min(currentValue + 1, 100));
    setQuantity(Math.min(currentValue + 1, 100));
  };

  const decrementQuantity = () => {
    const currentValue = form.getValues("quantity");
    form.setValue("quantity", Math.max(currentValue - 1, 1));
    setQuantity(Math.max(currentValue - 1, 1));
  };
  return (
    <FormField
      control={form.control}
      name="quantity"
      render={({ field }) => (
        <FormItem
          id={
            params.courseId === config.onboarding.courseId
              ? "order-step4"
              : `purchase_${params.courseId}`
          }
          className="w-fit"
        >
          <FormLabel>Quantity</FormLabel>
          <div className="flex w-fit items-center space-x-2">
            {[2, 5, 10, 25, 50].map((value) => (
              <Button
                key={value}
                type="button"
                size="icon"
                className="size-7 text-xs"
                variant={field.value === value ? "default" : "secondary"}
                onClick={() => handleQuantityChange(value)}
              >
                {value}
              </Button>
            ))}
          </div>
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
                {...field}
                placeholder="Quantity"
                type="number"
                min={1}
                max={100}
                className="w-[130px] text-center [appearance:textfield] focus-visible:ring-primary [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                onChange={(e) => {
                  const value = Math.max(
                    1,
                    Math.min(100, Number(e.target.value)),
                  );
                  setQuantity(value);
                  return field.onChange(value);
                }}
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
          <div className="text-[0.8rem] text-muted-foreground">
            <DiscountHoverCard
              organizationDiscount={organizationDiscount}
              currentDiscountType={discountType}
            />
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
