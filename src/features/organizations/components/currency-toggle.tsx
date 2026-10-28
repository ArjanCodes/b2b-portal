"use client";

import type { Currency } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { CURRENCY_LABELS } from "@/features/organizations/labels";
import { cn } from "@/lib/utils";

const SYMBOLS = { eur: "€", usd: "$" } satisfies Record<Currency, string>;

type Props = {
  value: Currency | undefined;
  options: Currency[];
  onValueChange: (value: Currency) => void;
  disabled?: boolean;
  pending?: boolean;
  "aria-label": string;
  title?: string;
};

export const CurrencyToggle = (props: Props) => {
  const { value, options, onValueChange, disabled, pending } = props;
  const isDisabled = disabled || pending;

  const select = (next: string) => {
    const currency = options.find((option) => option === next);

    if (currency && currency !== value) onValueChange(currency);
  };

  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={value ?? ""}
      onValueChange={select}
      disabled={isDisabled}
      aria-label={props["aria-label"]}
      title={props.title}
      className={cn(
        "gap-0 rounded-full bg-muted p-0.5",
        isDisabled && "cursor-not-allowed",
      )}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option}
          value={option}
          className="h-7 gap-1 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs data-[state=on]:disabled:opacity-100 disabled:pointer-events-auto disabled:cursor-not-allowed"
        >
          {pending && option === value ? (
            <Loader2Icon className="size-3 animate-spin" />
          ) : (
            <span>{SYMBOLS[option]}</span>
          )}
          {CURRENCY_LABELS[option]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};
