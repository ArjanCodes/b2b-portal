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
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { z } from "zod";

export type PromoCodeStatus = "idle" | "validating" | "valid" | "invalid";
type Props = {
  customerId: string;
  onPromoCodeValidated: (discount: number | null) => void;
};

export const PromoCode = (props: Props) => {
  const { customerId, onPromoCodeValidated } = props;
  const form = useFormContext<z.infer<typeof createOrderActionSchema>>();

  const [promoCodeStatus, setPromoCodeStatus] =
    useState<PromoCodeStatus>("idle");
  const [promoCodeError, setPromoCodeError] = useState<string | null>(null);

  const { executeAsync: validatePromoCode, isExecuting: isValidatingPromo } =
    useAction(validatePromoCodeAction, {
      onError: () => {
        setPromoCodeStatus("invalid");
        setPromoCodeError("The promotion code is invalid.");
      },
      onSuccess: ({ data }) => {
        setPromoCodeStatus("valid");
        setPromoCodeError(null);
        onPromoCodeValidated(data?.discountPercentage || null);
      },
      onExecute: () => {
        setPromoCodeStatus("validating");
        setPromoCodeError(null);
      },
      onSettled: ({ result: { data } }) => {
        if (!data || !data.discountPercentage) {
          setPromoCodeStatus("idle");
          onPromoCodeValidated(null);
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
                  setPromoCodeStatus("idle");
                  setPromoCodeError(null);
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
          {promoCodeStatus === "valid" && (
            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
              <CheckCircle2 className="size-4" />
              <span>Promotion code applied successfully</span>
            </div>
          )}
          {promoCodeStatus === "invalid" && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <XCircle className="size-4" />
              <span>{promoCodeError || "Invalid promotion code"}</span>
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
