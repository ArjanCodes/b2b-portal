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
import { getOrganizationOptions } from "@/features/organizations/db";
import { customerFilterFor } from "@/features/organizations/list-rows";
import { AcceptQuote } from "@/features/quotes/components/accept-quote";
import { CancelQuote } from "@/features/quotes/components/cancel-quote";
import {
  QUOTE_STATUS_OPTIONS,
  type QuoteStatusFilter,
} from "@/features/quotes/list";
import { loadQuotesList, type QuoteListRow } from "@/features/quotes/load";
import { formatUnixDateLong } from "@/lib/helpers/date";

const QUOTE_ROW = `${ROW} grid-cols-[minmax(0,1fr)_7rem_11rem_18.5rem]`;

const QuoteRow = (props: { row: QuoteListRow }) => {
  const { row } = props;
  const { organization } = row;

  return (
    <li className={QUOTE_ROW}>
      <RowOrganization
        number={row.number}
        organization={organization}
        customerId={row.customerId}
        detail={row.lineSummary}
      />
      <div>
        <Badge variant="secondary">{row.statusLabel}</Badge>
      </div>
      <RowAmount
        amount={row.amountTotal}
        currency={row.currency}
        caption={`Expires ${formatUnixDateLong(row.expiresAt)}`}
      />
      <div className="flex justify-end gap-2">
        <OpenInStripe href={row.dashboardUrl} />
        {row.statusLabel === "Open" && organization ? (
          <>
            <AcceptQuote organizationId={organization.id} quoteId={row.id} />
            <CancelQuote
              organizationId={organization.id}
              organizationName={organization.name}
              quoteId={row.id}
              number={row.number}
            />
          </>
        ) : null}
      </div>
    </li>
  );
};

type Props = {
  pathname: string;
  status?: string | string[];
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

  return (
    <div className="grid gap-4">
      <ListToolbar action={props.action}>
        <StatusFilter
          options={QUOTE_STATUS_OPTIONS}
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
            ? "No quotes match this filter."
            : "This organization has no Stripe customer yet."
        }
      >
        {rows.map((row) => (
          <QuoteRow key={row.id} row={row} />
        ))}
      </ListBox>
    </div>
  );
};
