"use client";
import { Separator } from "@/components/ui/separator";
import { config } from "@/config";
import { getDiscountLabel } from "@/lib/discount";
import { formatPrice } from "@/lib/string";
import { createOrderActionSchema } from "@/validations/order";
import { useParams } from "next/navigation";
import { useFormContext } from "react-hook-form";
import { z } from "zod";
import { usePriceBreakdown } from "./price";

type Props = {
  productName: string;
  unitPrice: number;
  organizationDiscount: number;
  promoCodeDiscount: number;
  country: string;
};

export const PriceBreakdown = (props: Props) => {
  const {
    productName,
    unitPrice,
    organizationDiscount = 0,
    promoCodeDiscount = 0,
    country,
  } = props;
  const params = useParams();
  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();

  const { subtotal, tax, total, discount, discountType, discountPercentage } =
    usePriceBreakdown({
      quantity: form.watch("quantity") || 1,
      unitPrice,
      organizationDiscount,
      promoCodeDiscount,
      country,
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
        <span className="text-muted-foreground">
          {productName} x {form.watch("quantity") || 1}
        </span>
        <span>
          {formatPrice(
            (unitPrice / 100) * (form.watch("quantity") || 1),
            config.stripe.baseCurrency,
          )}
        </span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">
          {getDiscountLabel(discountType, discountPercentage)}{" "}
          {discountPercentage && discountPercentage > 0
            ? `(${discountPercentage}%)`
            : ""}
        </span>
        <span>-{formatPrice(discount || 0, config.stripe.baseCurrency)}</span>
      </li>
      <Separator />
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        <span>{formatPrice(subtotal || 0, config.stripe.baseCurrency)}</span>
      </li>
      <li className="flex items-center justify-between">
        <span className="text-muted-foreground">Tax</span>
        <span>
          {formatPrice((tax?.amount || 0) / 100, config.stripe.baseCurrency)}
        </span>
      </li>
      <Separator />
      <li className="flex items-center justify-between font-semibold">
        <span className="text-muted-foreground">Total</span>
        <span>{formatPrice(total || 0, config.stripe.baseCurrency)}</span>
      </li>
    </ul>
  );
};
