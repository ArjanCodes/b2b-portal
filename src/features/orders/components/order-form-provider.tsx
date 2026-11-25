"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Currency } from "@prisma/client";
import { useParams, useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";
import { type Resolver, type UseFormReturn, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import {
  createOrderAction,
  validatePromoCodeAction,
} from "@/features/orders/actions";
import {
  buildOrderPricing,
  clampQuantity,
  type OrderPricing,
  type PromoCodeStatus,
  submittablePromoCode,
} from "@/features/orders/pricing";
import { createOrderActionSchema } from "@/features/orders/schema";
import { createCustomerQuoteAction } from "@/features/quotes/actions";
import { serverErrorMessage } from "@/lib/helpers/server-error";

export type OrderFormValues = z.output<typeof createOrderActionSchema>;
export type OrderFormStatus = "idle" | "submitting" | "error";

type PromoState = {
  status: PromoCodeStatus;
  discountPercentage: number;
  errorMessage?: string;
};

type OrderFormContextValue = {
  form: UseFormReturn<OrderFormValues>;
  pricing: OrderPricing;
  currency: Currency;
  orgDiscountPct: number;
  submitStatus: OrderFormStatus;
  submit: (values: OrderFormValues) => Promise<void>;
  isCreatingQuote: boolean;
  createQuote: (values: OrderFormValues) => Promise<void>;
  promo: PromoState & {
    validate: (code: string) => Promise<void>;
    reset: () => void;
  };
};

const OrderFormContext = createContext<OrderFormContextValue | null>(null);

export function useOrderForm() {
  const ctx = useContext(OrderFormContext);

  if (!ctx) {
    throw new Error("useOrderForm must be used within an OrderFormProvider");
  }

  return ctx;
}

type Props = {
  stripeProductId: string;
  unitPriceCents: number;
  currency: Currency;
  country: string | null;
  orgDiscountPct: number;
  children: ReactNode;
};

const DEFAULT_QUANTITY = 2;

/**
 * Owns everything the order page's client side needs: the form, the submit
 * action, the promo-code state, and the derived price preview. The preview is
 * a pure function of the form quantity plus server-provided constants, so
 * there is no client state to keep in sync.
 */
export function OrderFormProvider(props: Props) {
  const {
    stripeProductId,
    unitPriceCents,
    currency,
    country,
    orgDiscountPct,
    children,
  } = props;

  const router = useRouter();
  const params = useParams();

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(createOrderActionSchema) as Resolver<OrderFormValues>,
    mode: "onChange",
    defaultValues: {
      stripeProductId,
      quantity: DEFAULT_QUANTITY,
      reference: "",
      promoCode: "",
    },
  });

  const [submitStatus, setSubmitStatus] = useState<OrderFormStatus>("idle");
  const [promoState, setPromoState] = useState<PromoState>({
    status: "idle",
    discountPercentage: 0,
  });

  const { executeAsync: executeCreateOrder } = useAction(createOrderAction, {
    onExecute: () => {
      setSubmitStatus("submitting");
    },
    onSettled: () => {
      setSubmitStatus("idle");
    },
    onSuccess: ({ data }) => {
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
      setSubmitStatus("error");
    },
  });

  const { executeAsync: executeCreateQuote, isExecuting: isCreatingQuote } =
    useAction(createCustomerQuoteAction, {
      onSuccess: () => {
        toast.success("Quote created");
        router.push("/dashboard/organization/quotes");
      },
      onError: ({ error }) => {
        toast.error(
          serverErrorMessage(error.serverError, "Failed to create the quote"),
        );
      },
    });

  const { executeAsync: executeValidatePromoCode } = useAction(
    validatePromoCodeAction,
    {
      onExecute: () => {
        setPromoState({ status: "validating", discountPercentage: 0 });
      },
      onSuccess: ({ data }) => {
        setPromoState({
          status: "valid",
          discountPercentage: data?.discountPercentage || 0,
        });
      },
      onError: () => {
        setPromoState({
          status: "invalid",
          discountPercentage: 0,
          errorMessage: "The promotion code is invalid.",
        });
      },
    },
  );

  const quantity = clampQuantity(Number(form.watch("quantity")));
  const promoDiscountPct =
    promoState.status === "valid" ? promoState.discountPercentage : 0;

  const pricing = useMemo(
    () =>
      buildOrderPricing({
        unitPriceCents,
        quantity,
        country,
        orgDiscountPct,
        promoDiscountPct,
      }),
    [unitPriceCents, quantity, country, orgDiscountPct, promoDiscountPct],
  );

  const value = useMemo<OrderFormContextValue>(
    () => ({
      form,
      pricing,
      currency,
      orgDiscountPct,
      submitStatus,
      submit: async (values) => {
        if (isCreatingQuote) {
          return;
        }
        await executeCreateOrder({
          ...values,
          promoCode: submittablePromoCode(promoState.status, values.promoCode),
        });
      },
      isCreatingQuote,
      createQuote: async (values) => {
        if (submitStatus === "submitting") {
          return;
        }
        await executeCreateQuote({
          ...values,
          promoCode: submittablePromoCode(promoState.status, values.promoCode),
        });
      },
      promo: {
        ...promoState,
        validate: async (code) => {
          await executeValidatePromoCode({ promoCode: code.trim() });
        },
        reset: () => {
          setPromoState({ status: "idle", discountPercentage: 0 });
        },
      },
    }),
    [
      form,
      pricing,
      currency,
      orgDiscountPct,
      submitStatus,
      promoState,
      executeCreateOrder,
      isCreatingQuote,
      executeCreateQuote,
      executeValidatePromoCode,
    ],
  );

  return (
    <OrderFormContext.Provider value={value}>
      {children}
    </OrderFormContext.Provider>
  );
}
