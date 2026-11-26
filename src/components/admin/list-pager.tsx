import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import Link from "next/link";
import { listHref } from "@/components/admin/list";
import { PageSizeSelect } from "@/components/admin/page-size-select";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = {
  pathname: string;
  page: number;
  pageCount: number;
  pageSize: number;
  status?: string;
  organization?: string;
};

const PAGER_BUTTON = cn(
  buttonVariants({ variant: "outline" }),
  "size-8 rounded-lg p-0",
);

const PagerLink = (props: {
  href: string | null;
  label: string;
  children: React.ReactNode;
}) =>
  props.href ? (
    <Link href={props.href} aria-label={props.label} className={PAGER_BUTTON}>
      {props.children}
    </Link>
  ) : (
    <span
      aria-hidden
      aria-disabled
      className={cn(PAGER_BUTTON, "pointer-events-none opacity-35")}
    >
      {props.children}
    </span>
  );

export const ListPager = (props: Props) => {
  const { pathname, page, pageCount, pageSize, status, organization } = props;

  const hrefFor = (target: number) =>
    listHref(pathname, { status, organization, page: target, pageSize });
  const canPrevious = page > 1;
  const canNext = page < pageCount;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <PageSizeSelect
        pathname={pathname}
        pageSize={pageSize}
        status={status}
        organization={organization}
      />
      <div className="flex items-center gap-1.5">
        <PagerLink
          href={canPrevious ? hrefFor(1) : null}
          label="Go to first page"
        >
          <ChevronsLeft className="size-4" />
        </PagerLink>
        <PagerLink
          href={canPrevious ? hrefFor(page - 1) : null}
          label="Go to previous page"
        >
          <ChevronLeft className="size-4" />
        </PagerLink>
        <span className="min-w-[88px] text-center text-[13px] text-muted-foreground">
          Page {page} of {pageCount}
        </span>
        <PagerLink
          href={canNext ? hrefFor(page + 1) : null}
          label="Go to next page"
        >
          <ChevronRight className="size-4" />
        </PagerLink>
        <PagerLink
          href={canNext ? hrefFor(pageCount) : null}
          label="Go to last page"
        >
          <ChevronsRight className="size-4" />
        </PagerLink>
      </div>
    </div>
  );
};
