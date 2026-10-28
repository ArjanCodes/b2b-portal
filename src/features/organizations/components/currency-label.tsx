import type { Currency } from "@prisma/client";
import { cn } from "@/lib/utils";
import { CURRENCY_LABELS, CURRENCY_SYMBOLS } from "../labels";

export const CurrencyLabel = ({
  currency,
  className,
}: {
  currency: Currency;
  className?: string;
}) => (
  <span className={cn("inline-flex items-center gap-1", className)}>
    <span className="text-muted-foreground" aria-hidden>
      {CURRENCY_SYMBOLS[currency]}
    </span>
    {CURRENCY_LABELS[currency]}
  </span>
);
