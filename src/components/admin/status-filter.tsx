import Link from "next/link";
import { type StatusOption, statusHref } from "@/components/admin/list";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props<Value extends string> = {
  options: readonly StatusOption<Value>[];
  current: Value;
  defaultStatus: Value;
  pathname: string;
  organization?: string;
};

export const StatusFilter = <Value extends string>(props: Props<Value>) => {
  const { options, current, defaultStatus, pathname, organization } = props;

  return (
    <nav aria-label="Status" className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isActive = option.value === current;

        return (
          <Link
            key={option.value}
            href={statusHref({
              pathname,
              status: option.value,
              defaultStatus,
              organization,
            })}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              buttonVariants({
                variant: isActive ? "default" : "outline",
                size: "sm",
              }),
              "rounded-full",
            )}
          >
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
};
