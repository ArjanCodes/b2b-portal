import type { Currency } from "@prisma/client";
import { DollarSignIcon, EuroIcon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { CURRENCY_LABELS } from "../labels";

const ICONS = { eur: EuroIcon, usd: DollarSignIcon } satisfies Record<
  Currency,
  LucideIcon
>;

export const CurrencyLabel = ({
  currency,
  className,
}: {
  currency: Currency;
  className?: string;
}) => {
  const Icon = ICONS[currency];
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      {CURRENCY_LABELS[currency]}
    </span>
  );
};
