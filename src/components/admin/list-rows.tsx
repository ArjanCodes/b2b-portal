import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { RowActionLink } from "@/components/admin/row-action";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";

export const ROW =
  "grid items-center gap-4 px-4 py-3 transition-colors hover:bg-muted-foreground/6";

export const ADMIN_TABLE =
  "table-fixed [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4";

export const OpenInStripe = (props: { href: string }) => (
  <RowActionLink icon={ExternalLink} label="Open in Stripe" href={props.href} />
);

export const RowNumber = (props: {
  children: string;
  caption?: string;
  className?: string;
}) => (
  <div className={cn("min-w-0", props.className)}>
    {props.children ? (
      <p className="truncate text-[13px] text-secondary-foreground uppercase tabular-nums">
        {props.children}
      </p>
    ) : (
      <p className="truncate text-[13px] text-muted-foreground">Not assigned</p>
    )}
    {props.caption ? (
      <p className="truncate text-xs text-muted-foreground">{props.caption}</p>
    ) : null}
  </div>
);

export const RowOrganization = (props: {
  organization: { name: string; href: string } | null;
  customerId?: string | null;
  detail?: string;
  className?: string;
}) => {
  const { organization, customerId, detail, className } = props;

  return (
    <div className={cn("min-w-0", className)}>
      {organization ? (
        <Link
          href={organization.href}
          className="block truncate text-sm font-semibold hover:underline"
        >
          {organization.name}
        </Link>
      ) : (
        <p className="truncate text-sm text-muted-foreground">
          {customerId ?? "No customer"}
        </p>
      )}
      {detail ? (
        <p className="truncate text-[13px] text-muted-foreground">{detail}</p>
      ) : null}
    </div>
  );
};

export const RowAmount = (props: {
  amount: number;
  currency: string;
  caption?: string;
  align?: "left" | "right";
  className?: string;
}) => (
  <div className={cn(props.align === "right" && "text-right", props.className)}>
    <p className="text-sm tabular-nums">
      {formatCurrencyFromCents(props.amount, props.currency)}
    </p>
    {props.caption ? (
      <p className="text-xs text-muted-foreground">{props.caption}</p>
    ) : null}
  </div>
);

export const RowDate = (props: {
  children: React.ReactNode;
  className?: string;
}) => (
  <span className={cn("text-[13px] text-muted-foreground", props.className)}>
    {props.children}
  </span>
);

const pillTones = {
  attention: "border-amber-500/50 text-amber-600 dark:text-amber-400",
  info: "border-sky-500/50 text-sky-600 dark:text-sky-400",
  success: "border-emerald-500/50 text-emerald-600 dark:text-emerald-400",
  danger: "border-rose-500/50 text-rose-600 dark:text-rose-400",
  neutral: "border-input text-muted-foreground",
};

export type PillTone = keyof typeof pillTones;

export const StatusPill = (props: {
  tone: PillTone;
  className?: string;
  children: React.ReactNode;
}) => (
  <span
    className={cn(
      "inline-flex w-fit items-center rounded-full border bg-transparent px-2.5 py-[3px] text-xs leading-4 font-medium",
      pillTones[props.tone],
      props.className,
    )}
  >
    {props.children}
  </span>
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

export const ListCard = (props: {
  title: string;
  count: number;
  hint?: string;
  columns?: { className: string; headers: string[] };
  footer?: React.ReactNode;
  empty?: React.ReactNode;
  children: React.ReactNode;
}) => {
  const { title, count, hint, columns, footer, empty, children } = props;

  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <header className="flex items-center gap-2.5 px-4 py-3.5">
        <h2
          aria-label={`${title} (${count})`}
          className="text-base font-semibold tracking-[-0.01em]"
        >
          {title}
        </h2>
        <span className="rounded-full bg-secondary px-2 py-px text-xs font-semibold text-secondary-foreground tabular-nums">
          {count}
        </span>
        {hint ? (
          <span className="ml-auto text-[13px] text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </header>
      {count === 0 ? (
        <div className="border-t">{empty}</div>
      ) : (
        <>
          {columns ? (
            <div
              className={cn(
                "grid items-center gap-4 border-t px-4 py-2.5 text-xs font-semibold tracking-[0.01em] text-muted-foreground",
                columns.className,
              )}
            >
              {columns.headers.map((header) => (
                <span key={header || "actions"}>{header}</span>
              ))}
            </div>
          ) : null}
          <ul className="divide-y border-t">{children}</ul>
        </>
      )}
      {footer ? (
        <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t px-4 py-3 text-[13px] text-muted-foreground">
          {footer}
        </footer>
      ) : null}
    </section>
  );
};

export const EmptyRow = (props: { children: React.ReactNode }) => (
  <p className="px-4 py-6 text-center text-sm text-muted-foreground">
    {props.children}
  </p>
);
