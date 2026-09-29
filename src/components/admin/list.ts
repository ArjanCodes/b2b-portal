export const ALL_STATUSES = "all";

export const PAGE_SIZE = 25;

export type StatusOption<Value extends string> = {
  value: Value;
  label: string;
};

export const listHref = (
  pathname: string,
  params: { status?: string; organization?: string; page?: number },
) => {
  const search = new URLSearchParams();

  if (params.status) {
    search.set("status", params.status);
  }
  if (params.organization) {
    search.set("organization", params.organization);
  }
  if (params.page && params.page > 1) {
    search.set("page", String(params.page));
  }

  const query = search.toString();

  return query ? `${pathname}?${query}` : pathname;
};

export const statusHref = (props: {
  pathname: string;
  status: string;
  defaultStatus: string;
  organization?: string;
}) =>
  listHref(props.pathname, {
    status: props.status === props.defaultStatus ? undefined : props.status,
    organization: props.organization,
  });

export const parseStatus = <Value extends string>(
  options: readonly StatusOption<Value>[],
  raw: string | string[] | undefined,
  fallback: Value,
): Value => options.find((option) => option.value === raw)?.value ?? fallback;

export const statusArgument = <Value extends string>(
  status: Value,
): Exclude<Value, typeof ALL_STATUSES> | undefined =>
  status === ALL_STATUSES
    ? undefined
    : (status as Exclude<Value, typeof ALL_STATUSES>);

export const newestFirst = <Item extends { createdAt: number }>(
  items: Item[],
) => [...items].sort((left, right) => right.createdAt - left.createdAt);

export const parsePage = (raw: string | string[] | undefined) => {
  const page = typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;

  return Number.isFinite(page) ? Math.max(1, page) : 1;
};

export const paginate = <Item>(items: Item[], page: number) => {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  const offset = (current - 1) * PAGE_SIZE;
  const pageItems = items.slice(offset, offset + PAGE_SIZE);

  return {
    items: pageItems,
    page: current,
    pageCount,
    start: pageItems.length > 0 ? offset + 1 : 0,
    end: offset + pageItems.length,
    total,
  };
};
