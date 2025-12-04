"use client";
import { Button } from "@/components/ui/button";
import { config } from "@/config";
import { useAtomValue } from "jotai";
import { Loader2, ShoppingCart } from "lucide-react";
import { useParams } from "next/navigation";
import { orderFormStatusAtom } from "./atoms";

type Props = {};

export const SubmitButton = (props: Props) => {
  const params = useParams();
  const orderFormStatus = useAtomValue(orderFormStatusAtom);

  return (
    <Button
      className="ml-auto"
      type="submit"
      disabled={orderFormStatus === "submitting"}
      form="create-order-form"
      id={
        params.courseId === config.onboarding.courseId
          ? "order-step7"
          : `purchase_${params.courseId}`
      }
    >
      {orderFormStatus === "submitting" ? (
        <Loader2 className="mr-2 size-4 animate-spin" />
      ) : (
        <ShoppingCart className="mr-2 size-4" />
      )}
      Place Order
    </Button>
  );
};
