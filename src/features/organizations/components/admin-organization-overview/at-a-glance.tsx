import type { Organization } from "@prisma/client";
import { ChevronRight, ExternalLink } from "lucide-react";
import Link from "next/link";
import { formatCountry } from "@/features/inbox/core";
import { organizationSectionHref } from "@/features/organizations/sections";
import { formatDateTimeShort } from "@/lib/helpers/date";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";

type Props = {
  organization: Organization;
  adminUser: { name: string; email: string } | null;
};

const SEAT_ACCESS_LABELS = {
  INVOICE_FINALIZED: "On invoice finalized",
  PAYMENT_RECEIVED: "On payment received",
} as const satisfies Record<Organization["seatAccessPolicy"], string>;

const Muted = (props: { children: React.ReactNode }) => (
  <span className="text-muted-foreground">{props.children}</span>
);

export const AtAGlance = (props: Props) => {
  const { organization, adminUser } = props;
  const { billingAddress, stripeCustomerId } = organization;

  const address = [
    billingAddress.line1,
    billingAddress.line2,
    [billingAddress.postalCode, billingAddress.city].filter(Boolean).join(" "),
    billingAddress.state,
    formatCountry(billingAddress.country),
  ]
    .filter(Boolean)
    .join(", ");

  const rows = [
    {
      label: "Admin",
      value: adminUser?.name || <Muted>No admin user</Muted>,
    },
    {
      label: "Admin email",
      value: adminUser?.email || <Muted>No admin user</Muted>,
    },
    {
      label: "Billing email",
      value: organization.billingEmail || <Muted>Not set</Muted>,
    },
    {
      label: organization.status === "PENDING" ? "Signed up" : "Activated",
      value: organization.createdAt ? (
        formatDateTimeShort(organization.createdAt)
      ) : (
        <Muted>Unknown</Muted>
      ),
    },
    {
      label: "Billing address",
      value: address || <Muted>Not set</Muted>,
    },
    {
      label: "Tax ID",
      value: organization.taxId || <Muted>Not set</Muted>,
    },
    {
      label: "Stripe customer",
      value: stripeCustomerId ? (
        <a
          href={stripeDashboardUrl("customers", stripeCustomerId)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex max-w-full items-center gap-1 underline decoration-input underline-offset-[3px] hover:decoration-foreground"
        >
          <span className="truncate">{stripeCustomerId}</span>
          <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
        </a>
      ) : (
        <Muted>Not linked</Muted>
      ),
    },
    {
      label: "Seat access policy",
      value: SEAT_ACCESS_LABELS[organization.seatAccessPolicy],
    },
  ];

  return (
    <section
      data-admin-card
      className="grid gap-4 rounded-xl border bg-card p-4 px-[18px]"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[15px] font-semibold">At a glance</h2>
        <Link
          href={organizationSectionHref(organization.id, "details")}
          className="inline-flex items-center gap-0.5 text-[13px] text-secondary-foreground hover:text-foreground"
        >
          Edit details
          <ChevronRight className="size-3.5" />
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
        {rows.map(({ label, value }) => (
          <div key={label} className="grid min-w-0 gap-1">
            <dt className="text-xs font-medium text-muted-foreground">
              {label}
            </dt>
            <dd className="truncate text-sm">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
