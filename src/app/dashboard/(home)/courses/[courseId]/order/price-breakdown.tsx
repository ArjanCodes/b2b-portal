"use client";
import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/config";
import { getDiscountLabel } from "@/lib/discount";
import { formatPrice } from "@/lib/string";
import { createOrderActionSchema } from "@/validations/order";
import { useParams } from "next/navigation";
import { useFormContext } from "react-hook-form";
import { z } from "zod";
import { usePriceBreakdown } from "./price";

type Props = {
  customerId: string;
  productId: string;
  unitPrice: number;
  organizationDiscount: number;
  promoCodeDiscount: number;
};

export const PriceBreakdown = (props: Props) => {
  const {
    customerId,
    productId,
    unitPrice,
    organizationDiscount = 0,
    promoCodeDiscount = 0,
  } = props;
  const params = useParams();
  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();

  const {
    isPending,
    subtotal,
    tax,
    total,
    discount,
    discountType,
    discountPercentage,
  } = usePriceBreakdown({
    quantity: form.watch("quantity") || 1,
    customerId,
    productId,
    unitPrice,
    currency: config.stripe.baseCurrency,
    organizationDiscount,
    promoCodeDiscount,
  });

  return (
    <ul
      className="grid gap-3 text-sm"
      id={
        params.courseId === "66951fb942a33dd06c85e346"
          ? "order-step6"
          : `purchase_${params.courseId}`
      }
    >
      <li className="font-semibold">Price Breakdown</li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>{formatPrice(subtotal || 0, config.stripe.baseCurrency)}</span>
        )}
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Tax</span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>
            {formatPrice((tax?.amount || 0) / 100, config.stripe.baseCurrency)}
          </span>
        )}
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {getDiscountLabel(discountType, discountPercentage)}{" "}
          {discountPercentage && discountPercentage > 0
            ? `(${discountPercentage}%)`
            : ""}
        </span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>-{formatPrice(discount || 0, config.stripe.baseCurrency)}</span>
        )}
      </li>
      <li className="flex items-center justify-between font-semibold">
        <span className="text-muted-foreground">Total</span>
        {isPending ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span>{formatPrice(total || 0, config.stripe.baseCurrency)}</span>
        )}
      </li>
    </ul>
  );
};
