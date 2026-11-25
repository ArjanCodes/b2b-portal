import Link from "next/link";
import {
  ALL_STATUSES,
  paginate,
  parsePage,
  parsePageSize,
  parseStatus,
  statusHref,
} from "@/components/admin/list";
import { ListPager } from "@/components/admin/list-pager";
import {
  EmptyRow,
  ListCard,
  ListToolbar,
  OpenInStripe,
  type PillTone,
  ROW,
  RowAmount,
  RowDate,
  RowNumber,
  RowOrganization,
  StatusPill,
} from "@/components/admin/list-rows";
import { OrganizationFilter } from "@/components/admin/organization-filter";
import { StatusFilter } from "@/components/admin/status-filter";
import { getOrganizationOptions } from "@/features/organizations/db";
import { customerFilterFor } from "@/features/organizations/list-rows";
import { AcceptQuote } from "@/features/quotes/components/accept-quote";
import { CancelQuote } from "@/features/quotes/components/cancel-quote";
import { DownloadQuotePdf } from "@/features/quotes/components/download-quote-pdf";
import {
  QUOTE_STATUS_OPTIONS,
  type QuoteStatusFilter,
} from "@/features/quotes/list";
import { loadQuotesList, type QuoteListRow } from "@/features/quotes/load";
import { formatUnixDate } from "@/lib/helpers/date";

const QUOTE_COLUMNS = "xl:grid-cols-[9rem_minmax(0,1fr)_7rem_6rem_7rem_15rem]";

const QUOTE_ROW = `${ROW} grid-cols-[minmax(0,1fr)_auto] gap-y-1.5 ${QUOTE_COLUMNS}`;

const QUOTE_HEADER = `hidden xl:grid ${QUOTE_COLUMNS}`;

const STATUS_TONES: Record<QuoteListRow["statusLabel"], PillTone> = {
  Draft: "info",
  Open: "attention",
  Accepted: "success",
  Canceled: "neutral",
  Expired: "neutral",
};

const QuoteRow = (props: { row: QuoteListRow }) => {
  const { row } = props;
  const { organization } = row;

  return (
    <li className={QUOTE_ROW}>
      <RowNumber
        className="order-3 xl:order-none"
        caption={`Created ${formatUnixDate(row.createdAt)}`}
      >
        {row.number}
      </RowNumber>
      <RowOrganization
        className="order-1 xl:order-none"
        organization={organization}
        customerId={row.customerId}
        detail={row.lineSummary}
      />
      <RowAmount
        amount={row.amountTotal}
        currency={row.currency}
        align="right"
        className="order-2 xl:order-none"
      />
      <StatusPill
        className="order-4 justify-self-end xl:order-none xl:justify-self-auto"
        tone={STATUS_TONES[row.statusLabel]}
      >
        {row.statusLabel}
      </StatusPill>
      <RowDate className="order-5 xl:order-none">
        <span className="xl:hidden">Expires </span>
        {formatUnixDate(row.expiresAt)}
      </RowDate>
      <div className="order-6 xl:order-none flex justify-end gap-0.5">
        {row.statusLabel === "Open" && organization ? (
          <>
            <AcceptQuote
              organizationId={organization.id}
              organizationName={organization.name}
              quoteId={row.id}
              number={row.number}
            />
            <CancelQuote
              organizationId={organization.id}
              organizationName={organization.name}
              quoteId={row.id}
              number={row.number}
            />
          </>
        ) : null}
        {row.hasPdf ? (
          <DownloadQuotePdf quoteId={row.id} number={row.number} />
        ) : null}
        <OpenInStripe href={row.dashboardUrl} />
      </div>
    </li>
  );
};

type Props = {
  pathname: string;
  status?: string | string[];
  page?: string | string[];
  pageSize?: string | string[];
  defaultStatus: QuoteStatusFilter;
  organizationId?: string;
  showOrganizationFilter?: boolean;
  action?: React.ReactNode;
};

export const QuotesList = async (props: Props) => {
  const { pathname, defaultStatus, organizationId, showOrganizationFilter } =
    props;
  const status = parseStatus(QUOTE_STATUS_OPTIONS, props.status, defaultStatus);
  const customerFilter = await customerFilterFor(organizationId);

  const [rows, organizationOptions] = await Promise.all([
    customerFilter
      ? loadQuotesList({ status, customerId: customerFilter.customerId })
      : [],
    showOrganizationFilter ? getOrganizationOptions() : [],
  ]);

  const organization = showOrganizationFilter ? organizationId : undefined;
  const pageSize = parsePageSize(props.pageSize);
  const { items, page, pageCount, start, end, total } = paginate(
    rows,
    parsePage(props.page),
    pageSize,
  );
  const statusLabel =
    status === ALL_STATUSES
      ? "quotes"
      : `${status} ${total === 1 ? "quote" : "quotes"}`;
  const title =
    status === ALL_STATUSES
      ? "All quotes"
      : `${QUOTE_STATUS_OPTIONS.find((option) => option.value === status)?.label} quotes`;
  const statusToggle =
    status === ALL_STATUSES
      ? { status: defaultStatus, label: "Show open only" }
      : { status: ALL_STATUSES, label: "Show accepted, canceled and expired" };

  return (
    <div className="grid gap-4">
      <ListToolbar action={props.action}>
        <StatusFilter
          options={QUOTE_STATUS_OPTIONS}
          current={status}
          defaultStatus={defaultStatus}
          pathname={pathname}
          organization={organization}
          pageSize={pageSize}
        />
        {showOrganizationFilter ? (
          <OrganizationFilter
            options={organizationOptions}
            selected={organizationId}
            pathname={pathname}
            status={status === defaultStatus ? undefined : status}
            pageSize={pageSize}
          />
        ) : null}
        {defaultStatus === ALL_STATUSES ? null : (
          <Link
            href={statusHref({
              pathname,
              status: statusToggle.status,
              defaultStatus,
              organization,
              pageSize,
            })}
            className="px-1.5 text-[13px] text-muted-foreground hover:text-foreground"
          >
            {statusToggle.label}
          </Link>
        )}
      </ListToolbar>
      <ListCard
        title={title}
        count={total}
        columns={{
          className: QUOTE_HEADER,
          headers: [
            "Number",
            "Organization",
            "Amount",
            "Status",
            "Expires",
            "",
          ],
        }}
        empty={
          <EmptyRow>
            {customerFilter
              ? "No quotes match this filter."
              : "This organization has no Stripe customer yet."}
          </EmptyRow>
        }
        footer={
          <>
            <span>
              {pageCount > 1
                ? `${start}-${end} of ${total} ${statusLabel}`
                : `${total} ${statusLabel}`}
            </span>
            <ListPager
              pathname={pathname}
              page={page}
              pageCount={pageCount}
              pageSize={pageSize}
              status={status === defaultStatus ? undefined : status}
              organization={organization}
            />
          </>
        }
      >
        {items.map((row) => (
          <QuoteRow key={row.id} row={row} />
        ))}
      </ListCard>
    </div>
  );
};
