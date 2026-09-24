import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

export const ROW = "grid items-center gap-4 px-4 py-3";

export const ROW_GRID = `${ROW} grid-cols-[minmax(0,1fr)_auto_auto_12.5rem]`;

export const OpenInStripe = (props: { href: string }) => (
  <Button asChild size="sm" variant="outline">
    <a href={props.href} target="_blank" rel="noreferrer">
      <ExternalLink className="size-3.5" />
      Open in Stripe
    </a>
  </Button>
);

export const RowOrganization = (props: {
  organization: { name: string; href: string } | null;
  customerId?: string | null;
  number?: string;
  detail: string;
}) => {
  const { organization, customerId, number, detail } = props;

  return (
    <div className="min-w-0">
      <p className="flex min-w-0 items-baseline gap-2">
        {number ? (
          <span className="shrink-0 text-sm font-medium uppercase tabular-nums">
            {number}
          </span>
        ) : null}
        {organization ? (
          <Link
            href={organization.href}
            className="truncate font-medium hover:underline"
          >
            {organization.name}
          </Link>
        ) : (
          <span className="truncate text-sm text-muted-foreground">
            {customerId ?? "No customer"}
          </span>
        )}
      </p>
      <p className="truncate text-sm text-muted-foreground">{detail}</p>
    </div>
  );
};

export const RowAmount = (props: {
  amount: number;
  currency: string;
  caption?: string;
}) => (
  <div>
    <p className="text-sm text-muted-foreground tabular-nums">
      {formatCurrencyFromCents(props.amount, props.currency)}
    </p>
    {props.caption ? (
      <p className="text-xs text-muted-foreground">{props.caption}</p>
    ) : null}
  </div>
);

export const ListToolbar = (props: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex flex-wrap items-center gap-2">{props.children}</div>
    {props.action}
  </div>
);

export const ListBox = (props: {
  count: number;
  empty: string;
  children: React.ReactNode;
}) =>
  props.count === 0 ? (
    <p className="rounded-lg border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
      {props.empty}
    </p>
  ) : (
    <ul className="divide-y overflow-hidden rounded-lg border bg-card">
      {props.children}
    </ul>
  );
