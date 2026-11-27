"use client";

import { FileTextIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOrderForm } from "@/features/orders/components/order-form-provider";

export const GetQuoteButton = () => {
  const { form, createQuote, isCreatingQuote, submitStatus } = useOrderForm();

  return (
    <Button
      type="button"
      variant="outline"
      className="max-md:h-10"
      disabled={isCreatingQuote || submitStatus === "submitting"}
      onClick={form.handleSubmit(createQuote)}
    >
      {isCreatingQuote ? (
        <Loader2Icon className="mr-2 size-4 animate-spin" />
      ) : (
        <FileTextIcon className="mr-2 size-4" />
      )}
      Get a quote
    </Button>
  );
};
