export const ALL_STATUSES = "all";

export type StatusOption<Value extends string> = {
  value: Value;
  label: string;
};

export const listHref = (
  pathname: string,
  params: { status?: string; organization?: string },
) => {
  const search = new URLSearchParams();

  if (params.status) {
    search.set("status", params.status);
  }
  if (params.organization) {
    search.set("organization", params.organization);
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
