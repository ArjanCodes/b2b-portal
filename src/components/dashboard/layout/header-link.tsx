"use client";
import Link, { type LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = ButtonProps & {
  linkProps: LinkProps &
    React.AnchorHTMLAttributes<HTMLAnchorElement> & {
      activeLinks?: string[];
    };
  children: React.ReactNode;
};

export const HeaderLink = (props: Props) => {
  const { linkProps, children, className, ...buttonProps } = props;
  const { activeLinks, ...rest } = linkProps;

  const pathname = usePathname();

  const active =
    (activeLinks || []).some((link) => pathname.startsWith(link)) ||
    pathname === linkProps.href;

  return (
    <Button
      asChild
      variant="link"
      className={cn(
        className,
        active
          ? "text-foreground underline decoration-primary underline-offset-8"
          : "text-foreground underline-offset-8",
      )}
      {...buttonProps}
    >
      <Link prefetch={linkProps.target !== "_blank"} {...rest}>
        {children}
      </Link>
    </Button>
  );
};
