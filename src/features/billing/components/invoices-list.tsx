import Link from "next/link";
import { ALL_STATUSES, parseStatus, statusHref } from "@/components/admin/list";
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
} from "@/features/billing/list";
import { type InvoiceListRow, loadInvoicesList } from "@/features/billing/load";
import { getOrganizationOptions } from "@/features/organizations/db";
import { customerFilterFor } from "@/features/organizations/list-rows";
import { formatUnixDate } from "@/lib/helpers/date";

const INVOICE_GRID = "grid-cols-[9rem_minmax(0,1fr)_7rem_6rem_7rem_10rem]";

const INVOICE_ROW = `${ROW} ${INVOICE_GRID}`;

const STATUS_TONES: Record<InvoiceListRow["status"], PillTone> = {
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
      <RowNumber caption={`Created ${formatUnixDate(row.createdAt)}`}>
        {row.number}
      </RowNumber>
      <RowOrganization
        organization={row.organization}
        customerId={row.customerId}
        detail={row.lineSummary}
      />
      <RowAmount
        amount={row.amountTotal}
        currency={row.currency}
        align="right"
      />
      <StatusPill tone={STATUS_TONES[row.status]}>
        {INVOICE_STATUS_LABELS[row.status]}
      </StatusPill>
      <RowDate>
        {row.dueDate ? formatUnixDate(row.dueDate) : "No due date"}
      </RowDate>
      <div className="flex justify-end">
        <OpenInStripe href={row.dashboardUrl} />
      </div>
    </li>
  );
};

type Props = {
  pathname: string;
  status?: string | string[];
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
  const statusLabel =
    status === ALL_STATUSES
      ? "invoices"
      : `${status} ${rows.length === 1 ? "invoice" : "invoices"}`;
  const title =
    status === ALL_STATUSES
      ? "All invoices"
      : `${INVOICE_STATUS_OPTIONS.find((option) => option.value === status)?.label} invoices`;

  return (
    <div className="grid gap-4">
      <ListToolbar>
        <StatusFilter
          options={INVOICE_STATUS_OPTIONS}
          current={status}
          defaultStatus={defaultStatus}
          pathname={pathname}
          organization={organization}
        />
        {showOrganizationFilter ? (
          <OrganizationFilter
            options={organizationOptions}
            selected={organizationId}
            pathname={pathname}
            status={status === defaultStatus ? undefined : status}
          />
        ) : null}
      </ListToolbar>
      <ListCard
        title={title}
        count={rows.length}
        columns={{
          className: INVOICE_GRID,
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
              {rows.length} {statusLabel}
            </span>
            {status === ALL_STATUSES ? (
              <Link
                href={statusHref({
                  pathname,
                  status: defaultStatus,
                  defaultStatus,
                  organization,
                })}
                className="hover:text-foreground"
              >
                Show drafts only
              </Link>
            ) : (
              <Link
                href={statusHref({
                  pathname,
                  status: ALL_STATUSES,
                  defaultStatus,
                  organization,
                })}
                className="hover:text-foreground"
              >
                Show open, paid and void
              </Link>
            )}
          </>
        }
      >
        {rows.map((row) => (
          <InvoiceRow key={row.id} row={row} />
        ))}
      </ListCard>
    </div>
  );
};
