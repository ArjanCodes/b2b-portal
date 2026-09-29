import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type OrganizationSectionSegment,
  organizationSectionHref,
} from "@/features/organizations/sections";

type Props = {
  organizationId: string;
  users: number;
  seats: { total: number; assigned: number; unassigned: number };
  learners: number;
};

const SummaryCard = (props: {
  href: string;
  label: string;
  count: number;
  detail?: string;
}) => {
  const { href, label, count, detail } = props;

  return (
    <Link
      href={href}
      className="rounded-xl focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
    >
      <Card className="h-full transition-colors hover:bg-muted/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {label}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold tabular-nums">{count}</p>
          {detail ? (
            <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
          ) : null}
        </CardContent>
      </Card>
    </Link>
  );
};

export const SummaryCards = (props: Props) => {
  const { organizationId, users, seats, learners } = props;

  const hrefOf = (segment: OrganizationSectionSegment) =>
    organizationSectionHref(organizationId, segment);

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SummaryCard href={hrefOf("users")} label="Users" count={users} />
      <SummaryCard
        href={hrefOf("seats")}
        label="Seats"
        count={seats.total}
        detail={`${seats.assigned} assigned, ${seats.unassigned} unassigned`}
      />
      <SummaryCard
        href={hrefOf("learners")}
        label="Learners"
        count={learners}
      />
    </div>
  );
};
