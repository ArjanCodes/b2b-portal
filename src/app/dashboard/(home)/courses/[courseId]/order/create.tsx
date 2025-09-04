"use client";

import { createOrderAction } from "@/actions/order/create";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { LoadingImage } from "@/components/ui/loading-image";
import { Separator } from "@/components/ui/separator";
import { getDiscount } from "@/lib/discount";
import { createOrderActionSchema } from "@/validations/order";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, ShoppingCart } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import Stripe from "stripe";
import { z } from "zod";
import { OrderForm } from "./form";
import { OrganizationDetails } from "./organization-details";
import { usePriceBreakdown } from "./price";
import { PriceBreakdown } from "./price-breakdown";
import { UnitPrice } from "./unit-price";

type Props = {
  product: Stripe.Product;
  customer: Stripe.Customer;
};

export const CreateOrder = (props: Props) => {
  const { product, customer } = props;

  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();

  const { executeAsync, isExecuting } = useAction(createOrderAction, {
    onSuccess: ({ data }) => {
      toast.success("Order created successfully");
      router.push(
        `/dashboard/courses/${params.courseId}/order/confirmation/${data?.invoice?.id.replace(
          "in_",
          "",
        )}`,
      );
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to create order");
    },
  });

  const unitPrice = (product.default_price as Stripe.Price).unit_amount || 0;
  const currency = (product.default_price as Stripe.Price).currency || "usd";

  const form = useForm<z.infer<typeof createOrderActionSchema>>({
    resolver: zodResolver(createOrderActionSchema),
    mode: "onChange",
    defaultValues: {
      stripeProductId: product.id,
      quantity: Math.max(Number(searchParams.get("qty")) || 2, 2),
      reference: "",
    },
  });

  const discountPercentage = useMemo(
    () => getDiscount(form.watch("quantity") || 1) || 0,
    [form.watch("quantity")],
  );

  const { isPending, subtotal, tax, total, discount } = usePriceBreakdown({
    quantity: form.watch("quantity") || 1,
    customerId: customer.id,
    productId: product.id,
    unitPrice,
    currency,
  });

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="grid gap-0.5">
          <CardTitle className="group flex items-center gap-2 text-lg">
            Order Details
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-8 pb-4 md:flex-row">
          <div className="w-full md:w-1/3">
            <LoadingImage
              src={product.images[0]}
              width={1280}
              height={720}
              alt={product.name}
              className="rounded-xl"
            />
          </div>
          <div className="w-full space-y-4 md:w-2/3">
            <div>
              <h3 className="text-lg font-semibold">{product.name}</h3>
              <UnitPrice
                unitPrice={unitPrice}
                discountedUnitPrice={
                  unitPrice * (1 - discountPercentage * 0.01)
                }
                currency={currency}
              />
            </div>
            <Form {...form}>
              <OrderForm
                stripeProductId={product.id}
                createOrder={executeAsync}
              />
            </Form>
          </div>
        </div>
        <div className="grid gap-6">
          <Separator className="my-2" />
          <PriceBreakdown
            isPending={isPending}
            subtotal={subtotal || 0}
            tax={tax?.amount || 0}
            discountPercentage={discountPercentage || 0}
            discount={discount || 0}
            total={total || 0}
            currency={currency}
          />
        </div>
        <Separator className="my-4" />
        <OrganizationDetails
          name={customer.name}
          email={customer.email}
          address={customer.address}
          taxId={customer.tax_ids?.data[0]?.value}
        />
      </CardContent>
      <CardFooter>
        <Button
          className="ml-auto"
          type="submit"
          disabled={isExecuting || !customer.address}
          form="create-order-form"
          id={
            params.courseId === "66951fb942a33dd06c85e346"
              ? "order-step7"
              : `purchase_${params.courseId}`
          }
        >
          {isExecuting ? (
            <Loader2Icon className="mr-2 size-4 animate-spin" />
          ) : (
            <ShoppingCart className="mr-2 size-4" />
          )}
          Place Order
        </Button>
      </CardFooter>
    </Card>
  );
};
