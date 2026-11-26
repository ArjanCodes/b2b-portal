"use client";

import Link, { type LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Props = LinkProps & {
  basePath: string;
  children: React.ReactNode;
  target?: string;
  exact?: boolean;
};

export const HamburgerMenuLink = (props: Props) => {
  const { basePath, children, exact, href, target, ...rest } = props;

  const pathname = usePathname();

  const active =
    exact || href === basePath
      ? pathname === href
      : pathname.startsWith(href as string);

  return (
    <Link
      href={href}
      className={cn(
        "mx-[-0.65rem] flex items-center gap-4 rounded-xl px-3 py-2 text-muted-foreground hover:text-foreground",
        active && "bg-muted text-foreground",
      )}
      target={target}
      aria-current={active ? "page" : undefined}
      prefetch={target !== "_blank"}
      {...rest}
    >
      {children}
    </Link>
  );
};
