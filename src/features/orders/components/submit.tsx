"use client";

import { Loader2, ShoppingCart } from "lucide-react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useOrderForm } from "@/features/orders/components/order-form-provider";
import { orderStepId } from "@/features/orders/components/step-id";

export const SubmitButton = () => {
  const params = useParams();
  const { submitStatus, isCreatingQuote } = useOrderForm();

  return (
    <Button
      type="submit"
      disabled={submitStatus === "submitting" || isCreatingQuote}
      form="create-order-form"
      className="max-md:h-10"
      id={orderStepId(String(params.courseId), 7, "submit")}
    >
      {submitStatus === "submitting" ? (
        <Loader2 className="mr-2 size-4 animate-spin" />
      ) : (
        <ShoppingCart className="mr-2 size-4" />
      )}
      Place order
    </Button>
  );
};
