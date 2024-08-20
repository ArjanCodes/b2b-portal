"use client";

import { cn } from "@/lib/utils";
import Link, { LinkProps } from "next/link";
import { usePathname } from "next/navigation";

type Props = LinkProps & {
  basePath: string;
  children: React.ReactNode;
};

export const HamburgerMenuLink = (props: Props) => {
  const { basePath, children, href, ...rest } = props;

  const pathname = usePathname();

  const active =
    href === basePath
      ? pathname === basePath
      : pathname.startsWith(href as string);

  return (
    <Link
      href={href}
      className={cn(
        "mx-[-0.65rem] flex items-center gap-4 rounded-xl px-3 py-2 text-muted-foreground hover:text-foreground",
        active && "bg-muted text-foreground",
      )}
      {...rest}
    >
      {children}
    </Link>
  );
};
