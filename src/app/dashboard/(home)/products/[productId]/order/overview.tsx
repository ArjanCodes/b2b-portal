import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Separator } from "@/components/ui/separator";
import stripe from "@/lib/stripe";
import Stripe from "stripe";

type Props = {
  stripeProductId: string;
  quantity: number;
};

export async function OrderOverview(props: Props) {
  const { stripeProductId, quantity } = props;

  const product = await stripe.products.retrieve(stripeProductId, {
    expand: ["default_price"],
  });

  if (!product) {
    return null;
  }

  const price = product.default_price as Stripe.Price;
  const tax = 0;
  const discountPercentage = 0.1;
  const discount = (price.unit_amount! / 100) * discountPercentage;

  const subtotal = (price.unit_amount! / 100) * quantity;
  const total = subtotal + tax - discount;

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="grid gap-0.5">
          <CardTitle className="group flex items-center gap-2 text-lg">
            Order Overview
          </CardTitle>
          <CardDescription>
            Date:{" "}
            {new Date().toLocaleDateString("en-US", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="text-sm">
        <Separator className="mb-4" />
        <div className="grid gap-3">
          <div className="font-semibold">Order Details</div>
          <ul className="grid gap-3">
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {product.name} x <span>{quantity}</span>
              </span>
              €{(price.unit_amount! / 100).toFixed(2)}
            </li>
          </ul>
          <Separator className="my-2" />
          <ul className="grid gap-3">
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>€{subtotal.toFixed(2)}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Tax</span>
              <span>€{tax.toFixed(2)}</span>
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Discount</span>
              <span>-€{discount.toFixed(2)}</span>
            </li>
            <li className="flex items-center justify-between font-semibold">
              <span className="text-muted-foreground">Total</span>
              <span>€{total.toFixed(2)}</span>
            </li>
          </ul>
        </div>
        <Separator className="my-4" />
        <div className="grid gap-4">
          <div className="grid gap-3">
            <div className="font-semibold">Billing Information</div>
            <address className="grid gap-0.5 not-italic text-muted-foreground">
              <span>Liam Johnson</span>
              <span>1234 Main St.</span>
              <span>Anytown, CA 12345</span>
            </address>
          </div>
        </div>
        <Separator className="mt-4" />
      </CardContent>
      <CardFooter>
        <Button>Place Order</Button>
      </CardFooter>
    </Card>
  );
}
