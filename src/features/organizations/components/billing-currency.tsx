"use client";

import type { Currency } from "@prisma/client";
import { LockIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setOrganizationCurrencyAction } from "@/features/organizations/actions/members";
import { CurrencyToggle } from "@/features/organizations/components/currency-toggle";
import type { CurrencyLock } from "@/features/organizations/core";
import { CURRENCY_ORDER } from "@/features/organizations/labels";
import { serverErrorMessage } from "@/lib/helpers/server-error";

const LOCK_NOTES = {
  quote:
    "Locked while a quote is open. You can switch after it is accepted or canceled.",
  invoiceItem:
    "Locked while an invoice item is pending. You can switch after it is invoiced.",
  invoice: "Locked while an invoice is open. You can switch after it is paid.",
} satisfies Record<CurrencyLock["kind"], string>;

type Props = {
  currency: Currency;
  lockKind: CurrencyLock["kind"] | null;
};

export const BillingCurrency = ({ currency, lockKind }: Props) => {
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

  const select = (next: Currency) => {
    setRequested(next);
    execute({ currency: next });
  };

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-4">
        <div className="grid gap-1">
          <span className="text-sm font-medium leading-none">
            Billing currency
          </span>
          <span className="text-[0.8rem] text-muted-foreground">
            Used for prices, quotes, and invoices.
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {lockKind ? (
            <LockIcon className="size-3.5 text-muted-foreground" />
          ) : null}
          <CurrencyToggle
            value={requested ?? currency}
            options={CURRENCY_ORDER}
            onValueChange={select}
            disabled={!!lockKind}
            pending={isExecuting || isRefreshing}
            aria-label="Billing currency"
          />
        </div>
      </div>
      {lockKind ? (
        <p className="text-[0.8rem] text-muted-foreground">
          {LOCK_NOTES[lockKind]}
        </p>
      ) : null}
    </div>
  );
};
