"use client";
import { createOrderAction } from "@/actions/order";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { createOrderActionSchema } from "@/validations/order";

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
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAction } from "next-safe-action/hooks";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { getDiscount } from "./discount";

type Props = {
  stripeProductId: string;
  price: number;
  productName: string;
  children: React.ReactNode;
};

export const CreateOrder = (props: Props) => {
  const { stripeProductId, price, productName, children } = props;
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { executeAsync, isExecuting } = useAction(createOrderAction);

  const form = useForm<z.infer<typeof createOrderActionSchema>>({
    resolver: zodResolver(createOrderActionSchema),
    mode: "onChange",
    defaultValues: {
      productId: stripeProductId,
      quantity: Number(searchParams.get("qty")) || 1,
      reference: "",
    },
  });

  async function onSubmit(values: z.infer<typeof createOrderActionSchema>) {
    await executeAsync(values);
  }

  async function onChange(values: z.infer<typeof createOrderActionSchema>) {
    const { quantity } = values;
    const search = new URLSearchParams(searchParams);
    search.set("qty", quantity.toString());
    router.replace(pathname + "?" + search.toString());
  }

  const tax = 0;
  const discountPercentage = getDiscount(form.watch("quantity")) || 0;
  const discount =
    ((price * form.watch("quantity")) / 100) * discountPercentage;

  const subtotal = (price / 100) * form.watch("quantity");
  const total = subtotal + tax - discount;

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Order Form</CardTitle>
            <CardDescription>
              Fill out the form to place an order for {productName}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                onChange={form.handleSubmit(onChange)}
                className="grid gap-8"
              >
                <div className="grid grid-cols-1 gap-4">
                  <FormField
                    control={form.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Quantity"
                            type="number"
                            min={1}
                            max={100}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="reference"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reference</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="A reference or PO number"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
      <div>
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
                    {productName} x <span>{form.watch("quantity")}</span>
                  </span>
                  €{(price / 100).toFixed(2)}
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
                  <span className="text-muted-foreground">
                    Discount - {discountPercentage * 100}%
                  </span>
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
                  {children}
                </address>
              </div>
            </div>
            <Separator
              className={cn("mt-4", {
                "my-4": form.watch("reference"),
              })}
            />
            {form.watch("reference") ? (
              <div className="grid gap-4">
                <div className="grid gap-3">
                  <div className="font-semibold">Reference/PO number</div>
                  <div className="text-muted-foreground">
                    {form.watch("reference")}
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
          <CardFooter>
            <Button>Place Order</Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};
