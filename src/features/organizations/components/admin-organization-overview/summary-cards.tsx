import {
  Armchair,
  ChevronRight,
  GraduationCap,
  type LucideIcon,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  type OrganizationSectionSegment,
  organizationSectionHref,
} from "@/features/organizations/sections";

type Props = {
  organizationId: string;
  users: number;
  seats: {
    total: number;
    assigned: number;
    expired: number;
    unassigned: number;
  };
  learners: number;
};

const SummaryCard = (props: {
  href: string;
  icon: LucideIcon;
  label: string;
  count: number;
  detail: string;
}) => {
  const { href, icon: Icon, label, count, detail } = props;

  return (
    <Link
      href={href}
      className="grid gap-2.5 rounded-xl border bg-card p-4 px-[18px] transition-colors hover:bg-muted-foreground/6 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
    >
      <span className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
        <Icon className="size-4" />
        {label}
        <ChevronRight className="ml-auto size-4" />
      </span>
      <span className="text-[28px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
        {count}
      </span>
      <span className="text-[13px] text-secondary-foreground">{detail}</span>
    </Link>
  );
};

const seatsDetail = (seats: Props["seats"]) =>
  [
    `${seats.assigned} assigned`,
    `${seats.unassigned} unassigned`,
    seats.expired > 0 ? `${seats.expired} expired` : null,
  ]
    .filter((part) => part !== null)
    .join(" · ");

export const SummaryCards = (props: Props) => {
  const { organizationId, users, seats, learners } = props;

  const hrefOf = (segment: OrganizationSectionSegment) =>
    organizationSectionHref(organizationId, segment);

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <SummaryCard
        href={hrefOf("users")}
        icon={Users}
        label="Users"
        count={users}
        detail={users === 0 ? "No users yet" : "Admins and members"}
      />
      <SummaryCard
        href={hrefOf("seats")}
        icon={Armchair}
        label="Seats"
        count={seats.total}
        detail={seats.total === 0 ? "None purchased yet" : seatsDetail(seats)}
      />
      <SummaryCard
        href={hrefOf("learners")}
        icon={GraduationCap}
        label="Learners"
        count={learners}
        detail={learners === 0 ? "No learners added" : "Enrolled in courses"}
      />
    </div>
  );
};
