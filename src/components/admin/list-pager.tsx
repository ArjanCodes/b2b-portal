import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { listHref } from "@/components/admin/list";

type Props = {
  pathname: string;
  page: number;
  pageCount: number;
  status?: string;
  organization?: string;
};

const PAGER_BUTTON =
  "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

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
      className={`${PAGER_BUTTON} pointer-events-none opacity-35`}
    >
      {props.children}
    </span>
  );

export const ListPager = (props: Props) => {
  const { pathname, page, pageCount, status, organization } = props;

  if (pageCount <= 1) {
    return null;
  }

  const hrefFor = (target: number) =>
    listHref(pathname, { status, organization, page: target });

  return (
    <div className="flex items-center gap-1">
      <PagerLink
        href={page > 1 ? hrefFor(page - 1) : null}
        label="Previous page"
      >
        <ChevronLeft className="size-4" />
      </PagerLink>
      <span className="text-[13px] text-muted-foreground">
        Page {page} of {pageCount}
      </span>
      <PagerLink
        href={page < pageCount ? hrefFor(page + 1) : null}
        label="Next page"
      >
        <ChevronRight className="size-4" />
      </PagerLink>
    </div>
  );
};
