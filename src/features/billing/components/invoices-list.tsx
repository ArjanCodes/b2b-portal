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
import {
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_OPTIONS,
  type InvoiceStatusFilter,
  isKnownInvoiceStatus,
  type KnownInvoiceStatus,
} from "@/features/billing/list";
import { type InvoiceListRow, loadInvoicesList } from "@/features/billing/load";
import { getOrganizationOptions } from "@/features/organizations/db";
import { customerFilterFor } from "@/features/organizations/list-rows";
import { formatUnixDate } from "@/lib/helpers/date";

const INVOICE_COLUMNS =
  "xl:grid-cols-[9rem_minmax(0,1fr)_7rem_6rem_7rem_8.5rem]";

const INVOICE_ROW = `${ROW} grid-cols-[minmax(0,1fr)_auto] gap-y-1.5 ${INVOICE_COLUMNS}`;

const INVOICE_HEADER = `hidden xl:grid ${INVOICE_COLUMNS}`;

const STATUS_TONES: Record<KnownInvoiceStatus, PillTone> = {
  draft: "attention",
  open: "info",
  paid: "success",
  uncollectible: "danger",
  void: "neutral",
};

const InvoiceRow = (props: { row: InvoiceListRow }) => {
  const { row } = props;

  return (
    <li className={INVOICE_ROW}>
      <RowNumber
        className="order-3 xl:order-none"
        caption={`Created ${formatUnixDate(row.createdAt)}`}
      >
        {row.number}
      </RowNumber>
      <RowOrganization
        className="order-1 xl:order-none"
        organization={row.organization}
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
        tone={
          isKnownInvoiceStatus(row.status)
            ? STATUS_TONES[row.status]
            : "neutral"
        }
      >
        {isKnownInvoiceStatus(row.status)
          ? INVOICE_STATUS_LABELS[row.status]
          : row.status}
      </StatusPill>
      <RowDate className="order-5 xl:order-none">
        {row.dueDate ? (
          <>
            <span className="xl:hidden">Due </span>
            {formatUnixDate(row.dueDate)}
          </>
        ) : (
          "No due date"
        )}
      </RowDate>
      <div className="order-6 xl:order-none flex justify-end">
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
  defaultStatus: InvoiceStatusFilter;
  organizationId?: string;
  showOrganizationFilter?: boolean;
};

export const InvoicesList = async (props: Props) => {
  const { pathname, defaultStatus, organizationId, showOrganizationFilter } =
    props;
  const status = parseStatus(
    INVOICE_STATUS_OPTIONS,
    props.status,
    defaultStatus,
  );
  const customerFilter = await customerFilterFor(organizationId);

  const [rows, organizationOptions] = await Promise.all([
    customerFilter
      ? loadInvoicesList({ status, customerId: customerFilter.customerId })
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
      ? "invoices"
      : `${status} ${total === 1 ? "invoice" : "invoices"}`;
  const title =
    status === ALL_STATUSES
      ? "All invoices"
      : `${INVOICE_STATUS_OPTIONS.find((option) => option.value === status)?.label} invoices`;
  const statusToggle =
    status === ALL_STATUSES
      ? { status: defaultStatus, label: "Show drafts only" }
      : { status: ALL_STATUSES, label: "Show open, paid and void" };

  return (
    <div className="grid gap-4">
      <ListToolbar>
        <StatusFilter
          options={INVOICE_STATUS_OPTIONS}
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
          className: INVOICE_HEADER,
          headers: [
            "Number",
            "Organization",
            "Amount",
            "Status",
            "Due date",
            "",
          ],
        }}
        empty={
          <EmptyRow>
            {customerFilter
              ? "No invoices match this filter."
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
          <InvoiceRow key={row.id} row={row} />
        ))}
      </ListCard>
    </div>
  );
};
