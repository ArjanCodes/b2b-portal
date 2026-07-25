"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useOrderForm } from "@/features/orders/components/order-form-provider";

export const PromoCode = () => {
  const { form, promo } = useOrderForm();

  const isValidating = promo.status === "validating";

  return (
    <FormField
      control={form.control}
      name="promoCode"
      render={({ field }) => (
        <FormItem>
          <FormLabel>Promotion Code</FormLabel>
          <div className="flex gap-2">
            <FormControl>
              <Input
                placeholder="Enter promo code"
                {...field}
                onChange={(e) => {
                  field.onChange(e);
                  promo.reset();
                }}
                className="flex-1"
              />
            </FormControl>
            <Button
              type="button"
              variant="outline"
              onClick={() => promo.validate(field.value || "")}
              disabled={
                !field.value || field.value.trim() === "" || isValidating
              }
            >
              {isValidating ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Validating
                </>
              ) : (
                "Apply"
              )}
            </Button>
          </div>
          {promo.status === "valid" && (
            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
              <CheckCircle2 className="size-4" />
              <span>Promotion code applied successfully</span>
            </div>
          )}
          {promo.status === "invalid" && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <XCircle className="size-4" />
              <span>{promo.errorMessage || "Invalid promotion code"}</span>
            </div>
          )}
          <FormDescription>
            Enter a valid promotion code to receive additional discount.
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
