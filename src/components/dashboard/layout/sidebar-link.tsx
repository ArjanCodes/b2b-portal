"use client";

import { cn } from "@/lib/utils";
import Link, { LinkProps } from "next/link";
import { usePathname } from "next/navigation";

type Props = LinkProps & {
  children: React.ReactNode;
};

export const SidebarLink = (props: Props) => {
  const { children, href, ...rest } = props;

  const pathname = usePathname();

  const active =
    href === "/dashboard"
      ? pathname === "/dashboard"
      : pathname.startsWith(href as string);

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary",
        active && "bg-muted text-primary",
      )}
      {...rest}
    >
      {children}
    </Link>
  );
};
