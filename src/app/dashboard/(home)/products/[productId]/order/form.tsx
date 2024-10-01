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

import { zodResolver } from "@hookform/resolvers/zod";
import { useAction } from "next-safe-action/hooks";
import { useForm } from "react-hook-form";
import { z } from "zod";

type Props = {
  name: string;
  stripeProductId: string;
};

export const OrderForm = (props: Props) => {
  const { stripeProductId, name } = props;

  const { executeAsync, isExecuting } = useAction(createOrderAction);

  const form = useForm<z.infer<typeof createOrderActionSchema>>({
    resolver: zodResolver(createOrderActionSchema),
    mode: "onChange",
    defaultValues: {
      productId: stripeProductId,
      quantity: 1,
      reference: "",
    },
  });

  async function onSubmit(values: z.infer<typeof createOrderActionSchema>) {
    await executeAsync(values);
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-8">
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
                  <Input placeholder="A reference or PO number" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </form>
    </Form>
  );
};
