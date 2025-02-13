"use client";
import { createOrderAction } from "@/actions/order/create";
import { createOrderActionSchema } from "@/validations/order";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { LoadingImage } from "@/components/ui/loading-image";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/config";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, Minus, Plus, ShoppingCart } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import Stripe from "stripe";
import { z } from "zod";
import { DiscountHoverCard } from "./discount-card";
import { formatPrice, usePriceBreakdown } from "./price";

type Props = {
  stripeProduct: Stripe.Product;
  customer: Stripe.Customer;
};

export const CreateOrder = (props: Props) => {
  const { stripeProduct, customer } = props;

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();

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

  const form = useForm<z.infer<typeof createOrderActionSchema>>({
    resolver: zodResolver(createOrderActionSchema),
    mode: "onChange",
    defaultValues: {
      stripeProductId: stripeProduct.id,
      quantity: Math.max(Number(searchParams.get("qty")) || 2, 2),
      reference: "",
    },
  });

  const [isCustom, setIsCustom] = useState(false);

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
    await executeAsync(values);
  }

  async function onChange(values: z.infer<typeof createOrderActionSchema>) {
    const { quantity } = values;
    const search = new URLSearchParams(searchParams);
    search.set("qty", quantity.toString());
    router.replace(pathname + "?" + search.toString());
  }

  const unitPrice =
    (stripeProduct.default_price as Stripe.Price).unit_amount || 0;

  const currency =
    (stripeProduct.default_price as Stripe.Price).currency || "usd";

  const {
    isPending,
    subtotal,
    tax,
    total,
    discount,
    discountedUnitPrice,
    discountPercentage,
  } = usePriceBreakdown({
    quantity: form.watch("quantity") || 1,
    customerId: customer.id,
    productId: stripeProduct.id,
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
              src={stripeProduct.images[0]}
              width={1280}
              height={720}
              alt={stripeProduct.name}
              className="rounded-xl"
            />
          </div>
          <div className="w-full space-y-4 md:w-2/3">
            <div>
              <h3 className="text-lg font-semibold">{stripeProduct.name}</h3>
              {isPending ? (
                <div>
                  <div className="flex items-center gap-2 text-base text-muted-foreground">
                    <span>Unit Price:</span> <Skeleton className="h-5 w-16" />{" "}
                    <Skeleton className="h-5 w-16" />
                  </div>

                  <div className="mt-2">
                    <Skeleton className="h-5 w-96" />
                  </div>
                </div>
              ) : (
                <div className="text-base text-muted-foreground">
                  <span>Unit Price:</span>{" "}
                  <span
                    className={cn(
                      "text-base",
                      discountedUnitPrice && discountedUnitPrice !== unitPrice
                        ? "line-through"
                        : "",
                    )}
                  >
                    {formatPrice(unitPrice / 100, currency)}
                  </span>
                  {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
                    <span className="ml-2 text-primary">
                      {formatPrice(discountedUnitPrice / 100, currency)}
                    </span>
                  ) : null}
                  {discountedUnitPrice && discountedUnitPrice !== unitPrice ? (
                    <div className="mt-2 text-sm text-primary">
                      You save{" "}
                      {formatPrice(
                        (unitPrice - discountedUnitPrice) / 100,
                        currency,
                      )}{" "}
                      per unit!{" "}
                      {!config.featureFlags.seatDiscountTiersEnabled
                        ? "Thank you for being an early adopter!"
                        : ""}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
            <Form {...form}>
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
                                !isCustom && field.value === value
                                  ? "default"
                                  : "outline"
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
                        {config.featureFlags.seatDiscountTiersEnabled ? (
                          <div className="text-[0.8rem] text-muted-foreground">
                            <DiscountHoverCard />
                          </div>
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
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
                          <Input
                            placeholder="A reference or PO number"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          The reference will appear on your invoice. You can
                          leave this blank.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </form>
            </Form>
          </div>
        </div>
        <div className="grid gap-6">
          <Separator className="my-2" />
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
                <span>{formatPrice(subtotal || 0, currency)}</span>
              )}
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">Tax</span>
              {isPending ? (
                <Skeleton className="h-4 w-16" />
              ) : (
                <span>{formatPrice((tax?.amount || 0) / 100, currency)}</span>
              )}
            </li>
            <li className="flex items-center justify-between">
              <span className="text-muted-foreground">
                Discount{" "}
                {discountPercentage && discountPercentage > 0
                  ? `(${discountPercentage}%)`
                  : ""}
              </span>
              {isPending ? (
                <Skeleton className="h-4 w-16" />
              ) : (
                <span>-{formatPrice(discount || 0, currency)}</span>
              )}
            </li>
            <li className="flex items-center justify-between font-semibold">
              <span className="text-muted-foreground">Total</span>
              {isPending ? (
                <Skeleton className="h-4 w-16" />
              ) : (
                <span>{formatPrice(total || 0, currency)}</span>
              )}
            </li>
          </ul>
        </div>
        <Separator className="my-4" />
        {customer.address ? (
          <>
            <div className="grid gap-4 text-sm">
              <div className="grid gap-3">
                <address className="grid gap-0.5 not-italic text-muted-foreground">
                  <div className="font-semibold text-foreground">
                    Organization details
                  </div>
                  <span>{customer.name || customer.email}</span>
                  {customer.tax_ids?.data[0]?.value ? (
                    <span>{customer.tax_ids?.data[0].value}</span>
                  ) : null}
                </address>
                <address className="grid gap-0.5 not-italic text-muted-foreground">
                  <div className="font-semibold text-foreground">
                    Billing address
                  </div>
                  <span>{customer.address?.line1}</span>
                  <span>{customer.address?.line2}</span>
                  <span>
                    {customer.address?.city}, {customer.address?.state}{" "}
                    {customer.address?.postal_code}
                  </span>
                  <span>{customer.address?.country}</span>
                </address>
              </div>
            </div>
            <Separator className={cn("mt-4")} />
          </>
        ) : null}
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
