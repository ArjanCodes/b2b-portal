"use client";

import type { Currency } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setOrganizationCurrencyAction } from "@/features/organizations/actions/members";
import { CurrencyToggle } from "@/features/organizations/components/currency-toggle";
import { serverErrorMessage } from "@/lib/helpers/server-error";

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

  const onValueChange = (next: Currency) => {
    setRequested(next);
    execute({ currency: next });
  };

  return (
    <CurrencyToggle
      value={selected}
      options={DISPLAY_ORDER.filter((option) => available.includes(option))}
      onValueChange={onValueChange}
      pending={isPending}
      aria-label="Billing currency"
    />
  );
};
