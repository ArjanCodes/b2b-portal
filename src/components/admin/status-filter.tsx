import { type StatusOption, statusHref } from "@/components/admin/list";
import { FilterMenu } from "./filter-menu";

type Props<Value extends string> = {
  options: readonly StatusOption<Value>[];
  current: Value;
  defaultStatus: Value;
  pathname: string;
  organization?: string;
};

export const StatusFilter = <Value extends string>(props: Props<Value>) => {
  const { options, current, defaultStatus, pathname, organization } = props;
  const currentLabel =
    options.find((option) => option.value === current)?.label ?? current;

  return (
    <FilterMenu
      label="Status"
      value={currentLabel}
      options={options.map((option) => ({
        label: option.label,
        isActive: option.value === current,
        href: statusHref({
          pathname,
          status: option.value,
          defaultStatus,
          organization,
        }),
      }))}
    />
  );
};
