import type { Organization } from "@prisma/client";
import { ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCountry } from "@/features/inbox/core";
import { formatDateTime } from "@/lib/helpers/date";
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

const Lines = (props: { lines: (string | null | undefined)[] }) => (
  <>
    {props.lines.filter(Boolean).map((line) => (
      <span key={line} className="block">
        {line}
      </span>
    ))}
  </>
);

export const AtAGlance = (props: Props) => {
  const { organization, adminUser } = props;
  const { billingAddress, stripeCustomerId } = organization;

  const rows = [
    {
      label: "Admin",
      value: adminUser ? (
        <Lines lines={[adminUser.name, adminUser.email]} />
      ) : (
        <Muted>No admin user</Muted>
      ),
    },
    {
      label: "Billing email",
      value: organization.billingEmail || <Muted>Not set</Muted>,
    },
    {
      label: "Billing address",
      value: (
        <Lines
          lines={[
            billingAddress.line1,
            billingAddress.line2,
            [billingAddress.postalCode, billingAddress.city]
              .filter(Boolean)
              .join(" "),
            billingAddress.state,
            formatCountry(billingAddress.country),
          ]}
        />
      ),
    },
    {
      label: "Tax id",
      value: organization.taxId || <Muted>Not set</Muted>,
    },
    {
      label: "Stripe customer",
      value: stripeCustomerId ? (
        <a
          href={stripeDashboardUrl("customers", stripeCustomerId)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-mono text-sm hover:underline"
        >
          {stripeCustomerId}
          <ExternalLink className="size-3.5" />
        </a>
      ) : (
        <Muted>Not linked</Muted>
      ),
    },
    {
      label: "Signed up",
      value: organization.createdAt ? (
        formatDateTime(organization.createdAt)
      ) : (
        <Muted>Unknown</Muted>
      ),
    },
    {
      label: "Seat access",
      value: SEAT_ACCESS_LABELS[organization.seatAccessPolicy],
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">At a glance</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
          {rows.map(({ label, value }) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
};
