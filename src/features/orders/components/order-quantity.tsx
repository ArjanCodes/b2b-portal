"use client";

import { Minus, Plus } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { orderStepId } from "@/features/orders/components/step-id";
import { clampQuantity } from "@/features/orders/pricing";
import { DiscountHoverCard } from "./discount-card";

export const OrderQuantity = () => {
  const params = useParams();
  const { form, pricing, orgDiscountPct } = useOrderForm();

  const setQuantity = (value: number) => {
    form.setValue("quantity", clampQuantity(value), { shouldValidate: true });
  };

  return (
    <FormField
      control={form.control}
      name="quantity"
      render={({ field }) => (
        <FormItem
          id={orderStepId(String(params.courseId), 4, "quantity")}
          className="w-fit"
        >
          <FormLabel>Number of seats</FormLabel>
          <div className="flex w-fit items-center space-x-2">
            {[2, 5, 10, 25, 50].map((value) => (
              <Button
                key={value}
                type="button"
                size="icon"
                className="size-10 text-xs md:size-8"
                variant={field.value === value ? "secondary" : "outline"}
                aria-pressed={field.value === value}
                onClick={() => setQuantity(value)}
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
              aria-label="Decrease seats"
              onClick={() => setQuantity(Number(field.value) - 1)}
              className="mr-2 max-md:size-10"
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
                className="w-[130px] text-center max-md:h-10 [appearance:textfield] focus-visible:ring-primary [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                onChange={(e) =>
                  field.onChange(clampQuantity(Number(e.target.value)))
                }
              />
            </FormControl>

            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Increase seats"
              onClick={() => setQuantity(Number(field.value) + 1)}
              className="ml-2 max-md:size-10"
            >
              <Plus className="size-4" />
            </Button>
          </div>
          <div className="text-[0.8rem] text-muted-foreground">
            <DiscountHoverCard
              organizationDiscount={orgDiscountPct}
              currentDiscountType={pricing.discount.type}
            />
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
