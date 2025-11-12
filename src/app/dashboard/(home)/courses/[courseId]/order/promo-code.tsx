"use client";
import { validatePromoCodeAction } from "@/actions/order/validate-promo-code";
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
import { createOrderActionSchema } from "@/validations/order";
import { useAtom } from "jotai";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useFormContext } from "react-hook-form";
import { z } from "zod";
import { promoCodeDiscountAtom } from "./atoms";

type Props = {
  customerId: string;
};

export const PromoCode = (props: Props) => {
  const { customerId } = props;
  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();
  const [promoCodeDiscount, setPromoCodeDiscount] = useAtom(
    promoCodeDiscountAtom,
  );

  const { executeAsync: validatePromoCode, isExecuting: isValidatingPromo } =
    useAction(validatePromoCodeAction, {
      onError: () => {
        setPromoCodeDiscount({
          status: "invalid",
          discountPercentage: 0,
          errorMessage: "The promotion code is invalid.",
        });
      },
      onSuccess: ({ data }) => {
        setPromoCodeDiscount({
          status: "valid",
          discountPercentage: data?.discountPercentage || 0,
        });
      },
      onExecute: () => {
        setPromoCodeDiscount({
          status: "validating",
          discountPercentage: 0,
        });
      },
      onSettled: ({ result: { data } }) => {
        if (!data || !data.discountPercentage) {
          setPromoCodeDiscount({
            status: "invalid",
            discountPercentage: 0,
            errorMessage: "The promotion code is invalid.",
          });
        }
      },
    });

  const handleValidatePromoCode = async (code: string) => {
    await validatePromoCode({
      promoCode: code.trim(),
      customerId,
    });
  };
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
                  setPromoCodeDiscount({
                    status: "idle",
                    discountPercentage: 0,
                  });
                }}
                className="flex-1"
              />
            </FormControl>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleValidatePromoCode(field.value || "")}
              disabled={
                !field.value || field.value.trim() === "" || isValidatingPromo
              }
            >
              {isValidatingPromo ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Validating
                </>
              ) : (
                "Apply"
              )}
            </Button>
          </div>
          {promoCodeDiscount.status === "valid" && (
            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
              <CheckCircle2 className="size-4" />
              <span>Promotion code applied successfully</span>
            </div>
          )}
          {promoCodeDiscount.status === "invalid" && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <XCircle className="size-4" />
              <span>
                {promoCodeDiscount.errorMessage || "Invalid promotion code"}
              </span>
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
