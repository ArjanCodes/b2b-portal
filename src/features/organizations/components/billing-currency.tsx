"use client";

import type { Currency } from "@prisma/client";
import { LockIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { setOrganizationCurrencyAction } from "@/features/organizations/actions/members";
import { CurrencyLabel } from "@/features/organizations/components/currency-label";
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
  readOnly?: boolean;
};

export const BillingCurrency = ({
  currency,
  lockKind,
  readOnly = false,
}: Props) => {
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
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Label htmlFor="billing-currency">Billing currency</Label>
        {lockKind || readOnly ? (
          <LockIcon className="size-3.5 text-muted-foreground" />
        ) : null}
      </div>
      <Select
        value={requested ?? currency}
        onValueChange={(next: Currency) => select(next)}
        disabled={readOnly || !!lockKind || isExecuting || isRefreshing}
      >
        <SelectTrigger id="billing-currency" className="rounded-lg">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CURRENCY_ORDER.map((option) => (
            <SelectItem key={option} value={option}>
              <CurrencyLabel currency={option} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-[0.8rem] text-muted-foreground">
        {readOnly
          ? "Only organization admins can change the billing currency."
          : lockKind
            ? LOCK_NOTES[lockKind]
            : "Used for prices, quotes, and invoices."}
      </p>
    </div>
  );
};
