"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAtomValue, useSetAtom } from "jotai";
import { useParams, useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { type Resolver, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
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
import { config } from "@/config";
import { createOrderAction } from "@/features/orders/actions";
import {
  discountInfoAtom,
  orderFormStatusAtom,
  quantityAtom,
} from "@/features/orders/atoms";
import { createOrderActionSchema } from "@/features/orders/schema";
import { OrderQuantity } from "./order-quantity";
import { PromoCode } from "./promo-code";

type Props = {
  stripeProductId: string;
  customerId: string;
};

export const CreateOrderForm = (props: Props) => {
  const { stripeProductId, customerId } = props;

  const quantity = useAtomValue(quantityAtom);
  const router = useRouter();
  const params = useParams();

  const { discountType } = useAtomValue(discountInfoAtom);
  const setOrderFormStatus = useSetAtom(orderFormStatusAtom);

  const { executeAsync: handleCreateOrder } = useAction(createOrderAction, {
    onExecute: () => {
      setOrderFormStatus("submitting");
    },
    onSettled: () => {
      setOrderFormStatus("idle");
    },
    onSuccess: ({ data }) => {
      setOrderFormStatus("idle");
      toast.success("Order created successfully");
      router.push(
        `/dashboard/courses/${params.courseId}/order/confirmation/${data?.invoice?.id.replace(
          "in_",
          "",
        )}`,
      );
    },
    onError: () => {
      toast.error("Failed to create order");
      setOrderFormStatus("error");
    },
  });

  const form = useForm<z.output<typeof createOrderActionSchema>>({
    resolver: zodResolver(createOrderActionSchema) as Resolver<
      z.output<typeof createOrderActionSchema>
    >,
    mode: "onChange",
    defaultValues: {
      stripeProductId,
      quantity,
      reference: "",
      promoCode: "",
    },
  });

  async function onSubmit(values: z.infer<typeof createOrderActionSchema>) {
    await handleCreateOrder(values);
  }

  return (
    <>
      <Form {...form}>
        <div className="mb-8">
          <form
            id="create-order-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-8"
          >
            <div className="grid gap-4">
              <OrderQuantity discountType={discountType || "none"} />
              {config.featureFlags.promoCodeEnabled ? (
                <PromoCode customerId={customerId} />
              ) : null}
              <FormField
                control={form.control}
                name="reference"
                render={({ field }) => (
                  <FormItem
                    id={
                      params.courseId === config.onboarding.courseId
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
                      The reference will appear on your invoice. You can leave
                      this blank.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </form>
        </div>
      </Form>
    </>
  );
};
