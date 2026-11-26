import { ExternalLink } from "lucide-react";
import Link from "next/link";
import {
  EmptyRow,
  ListCard,
  ROW,
  RowOrganization,
} from "@/components/admin/list-rows";
import {
  type ActivityRow,
  RECENT_ACTIVITY_LIMIT,
} from "@/features/events/core";
import { cn } from "@/lib/utils";

const ACTIVITY_GRID =
  "grid-cols-[minmax(0,1fr)_auto] gap-y-1 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,0.8fr)_7.5rem]";

const ActivityItem = (props: { row: ActivityRow }) => {
  const { row } = props;
  const isExternal = row.href.startsWith("http");

  return (
    <li className={cn(ROW, ACTIVITY_GRID)}>
      <div className="min-w-0 md:order-1">
        {isExternal ? (
          <a
            href={row.href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 wrap-break-word text-sm font-semibold hover:underline"
          >
            {row.title}
            <ExternalLink className="size-3.5 shrink-0 text-muted-foreground" />
          </a>
        ) : (
          <Link
            href={row.href}
            className="block wrap-break-word text-sm font-semibold hover:underline"
          >
            {row.title}
          </Link>
        )}
        <p className="wrap-break-word text-[13px] text-muted-foreground">
          {row.text}
        </p>
      </div>
      <span className="self-start text-[13px] text-muted-foreground tabular-nums md:order-4 md:self-center">
        {row.age}
      </span>
      <div className="col-span-2 min-w-0 md:order-2 md:col-span-1">
        <RowOrganization organization={row.organization} />
      </div>
      <span
        className={cn(
          "col-span-2 truncate text-[13px] text-secondary-foreground md:order-3 md:col-span-1",
          row.actorName ? null : "hidden md:block",
        )}
      >
        {row.actorName ? `by ${row.actorName}` : null}
      </span>
    </li>
  );
};

export const RecentActivity = (props: { rows: ActivityRow[] }) => {
  const { rows } = props;

  return (
    <ListCard
      title="Recent activity"
      count={rows.length}
      hint={`Latest ${RECENT_ACTIVITY_LIMIT} events`}
      empty={<EmptyRow>No activity yet</EmptyRow>}
    >
      {rows.map((row) => (
        <ActivityItem key={row.id} row={row} />
      ))}
    </ListCard>
  );
};
