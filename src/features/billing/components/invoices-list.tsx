import { parseStatus } from "@/components/admin/list";
import {
  ListBox,
  ListToolbar,
  OpenInStripe,
  ROW,
  RowAmount,
  RowOrganization,
} from "@/components/admin/list-rows";
import { OrganizationFilter } from "@/components/admin/organization-filter";
import { StatusFilter } from "@/components/admin/status-filter";
import { Badge } from "@/components/ui/badge";
import {
  INVOICE_STATUS_LABELS,
  INVOICE_STATUS_OPTIONS,
  type InvoiceStatusFilter,
} from "@/features/billing/list";
import { type InvoiceListRow, loadInvoicesList } from "@/features/billing/load";
import { getOrganizationOptions } from "@/features/organizations/db";
import { customerFilterFor } from "@/features/organizations/list-rows";
import { formatUnixDateLong } from "@/lib/helpers/date";

const INVOICE_ROW = `${ROW} grid-cols-[minmax(0,1fr)_7rem_11rem_8.5rem]`;

const InvoiceRow = (props: { row: InvoiceListRow }) => {
  const { row } = props;

  return (
    <li className={INVOICE_ROW}>
      <RowOrganization
        number={row.number}
        organization={row.organization}
        customerId={row.customerId}
        detail={row.lineSummary}
      />
      <div>
        <Badge variant="secondary">{INVOICE_STATUS_LABELS[row.status]}</Badge>
      </div>
      <RowAmount
        amount={row.amountTotal}
        currency={row.currency}
        caption={
          row.dueDate ? `Due ${formatUnixDateLong(row.dueDate)}` : "No due date"
        }
      />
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

  return (
    <div className="grid gap-4">
      <ListToolbar>
        <StatusFilter
          options={INVOICE_STATUS_OPTIONS}
          current={status}
          defaultStatus={defaultStatus}
          pathname={pathname}
          organization={showOrganizationFilter ? organizationId : undefined}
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
      <ListBox
        count={rows.length}
        empty={
          customerFilter
            ? "No invoices match this filter."
            : "This organization has no Stripe customer yet."
        }
      >
        {rows.map((row) => (
          <InvoiceRow key={row.id} row={row} />
        ))}
      </ListBox>
    </div>
  );
};
