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
import { createOrderActionSchema } from "@/validations/order";
import { zodResolver } from "@hookform/resolvers/zod";
import { Course } from "@prisma/client";
import { Loader2Icon, ShoppingCart } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import Stripe from "stripe";
import { z } from "zod";
import { MarkdownDescriptionDialog } from "../markdown-description-dialog";
import { OrderForm } from "./form";
import { OrganizationDetails } from "./organization-details";
import { usePriceBreakdown } from "./price";
import { PriceBreakdown } from "./price-breakdown";
import { UnitPrice } from "./unit-price";

type Props = {
  course: Course;
  customer: Stripe.Customer;
  organizationDiscountPercentage?: number | null;
  markdownDescription?: string;
};

export const CreateOrder = (props: Props) => {
  const {
    course,
    customer,
    organizationDiscountPercentage,
    markdownDescription,
  } = props;

  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const [validatedPromoDiscount, setValidatedPromoDiscount] = useState<
    number | null
  >(null);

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

  const unitPrice =
    course.prices.find((p) => p.currency === "eur")?.amount || 0;
  const currency =
    course.prices.find((p) => p.currency === "eur")?.currency || "usd";

  const form = useForm<z.infer<typeof createOrderActionSchema>>({
    resolver: zodResolver(createOrderActionSchema),
    mode: "onChange",
    defaultValues: {
      stripeProductId: course.stripeProductId,
      quantity: Math.max(Number(searchParams.get("qty")) || 2, 2),
      reference: "",
      promoCode: "",
    },
  });

  const handlePromoCodeValidated = useCallback((discount: number | null) => {
    setValidatedPromoDiscount(discount);
  }, []);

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
    customerId: customer.id,
    productId: course.stripeProductId,
    unitPrice,
    currency,
    organizationDiscountPercentage,
    promoCodeDiscount: validatedPromoDiscount,
  });

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="font-semibold md:text-xl">
            Order details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid items-center gap-8 pb-6 xl:grid-cols-2">
            <div className="order-2 w-full space-y-4 xl:order-1">
              <div className="space-y-4">
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
                  {course.name}
                </h1>
                <p className="text-base text-muted-foreground md:text-lg">
                  {course.description}{" "}
                  {markdownDescription && (
                    <MarkdownDescriptionDialog
                      description={markdownDescription}
                      trigger={
                        <span className="cursor-pointer font-medium text-primary underline underline-offset-4">
                          Read more...
                        </span>
                      }
                    />
                  )}
                </p>
                <UnitPrice
                  unitPrice={unitPrice}
                  discountedUnitPrice={
                    unitPrice * (1 - discountPercentage * 0.01)
                  }
                  currency={currency}
                />
              </div>
            </div>

            <div className="order-1 w-full max-w-xl xl:order-2">
              <LoadingImage
                src={course.imageUrl!}
                width={1280}
                height={720}
                alt={course.name}
                className="rounded-xl"
              />
            </div>
          </div>
          <div>
            <Form {...form}>
              <OrderForm
                stripeProductId={course.stripeProductId}
                createOrder={executeAsync}
                organizationDiscountPercentage={organizationDiscountPercentage}
                discountType={discountType}
                customerId={customer.id}
                onPromoCodeValidated={handlePromoCodeValidated}
              />
            </Form>
          </div>

          <div className="grid gap-6">
            <Separator className="my-2" />
            <PriceBreakdown
              isPending={isPending}
              subtotal={subtotal || 0}
              tax={tax?.amount || 0}
              discountPercentage={discountPercentage || 0}
              discountType={discountType}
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
    </>
  );
};
