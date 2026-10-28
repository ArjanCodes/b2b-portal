"use client";

import type { Currency } from "@prisma/client";
import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setOrganizationCurrencyAction } from "@/features/organizations/actions/members";
import { serverErrorMessage } from "@/lib/helpers/server-error";

const SYMBOLS = { eur: "€", usd: "$" } satisfies Record<Currency, string>;

const DISPLAY_ORDER = ["eur", "usd"] satisfies Currency[];

type Props = {
  currency: Currency;
  available: Currency[];
};

export const CurrencySwitcher = ({ currency, available }: Props) => {
  const router = useRouter();
  const [requested, setRequested] = useState<Currency | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const { execute, isExecuting } = useAction(setOrganizationCurrencyAction, {
    onSuccess: () => {
      startRefresh(() => {
        router.refresh();
        setRequested(null);
      });
    },
    onError: ({ error }) => {
      setRequested(null);
      toast.error(
        serverErrorMessage(
          error.serverError,
          "Could not switch the currency. Please try again.",
        ),
      );
    },
  });

  const selected = requested ?? currency;
  const isPending = isExecuting || isRefreshing;

  const onValueChange = (value: string) => {
    const next = available.find((option) => option === value);

    if (!next || next === selected) return;

    setRequested(next);
    execute({ currency: next });
  };

  const options = DISPLAY_ORDER.filter((option) => available.includes(option));

  return (
    <ToggleGroup
      type="single"
      size="sm"
      value={selected}
      onValueChange={onValueChange}
      disabled={isPending}
      aria-label="Billing currency"
      className="gap-0 rounded-full bg-muted p-0.5"
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option}
          value={option}
          className="h-7 gap-1 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-muted-foreground data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:shadow-xs"
        >
          {isPending && option === selected ? (
            <Loader2Icon className="size-3 animate-spin" />
          ) : (
            <span>{SYMBOLS[option]}</span>
          )}
          {option.toUpperCase()}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
};
