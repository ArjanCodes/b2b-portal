"use client";

import * as React from "react";

import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import Link, { LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "./button";

const Sidebar = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  return (
    <div
      className={cn("flex h-full max-h-screen flex-col gap-2", className)}
      ref={ref}
    >
      {props.children}
    </div>
  );
});

Sidebar.displayName = "Sidebar";

const SidebarHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        "flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-6",
        className,
      )}
      {...props}
    />
  );
});

SidebarHeader.displayName = "SidebarHeader";

const SidebarContent = React.forwardRef<
  HTMLUListElement,
  React.HTMLAttributes<HTMLUListElement>
>(({ className, ...props }, ref) => {
  return (
    <ul
      ref={ref}
      className={cn("flex-1 overflow-y-auto", className)}
      {...props}
    />
  );
});

SidebarContent.displayName = "SidebarContent";

const SidebarItem = React.forwardRef<
  HTMLLIElement,
  React.HTMLAttributes<HTMLLIElement>
>(({ className, ...props }, ref) => {
  return <li ref={ref} className={cn("", className)} {...props} />;
});

SidebarItem.displayName = "SidebarItem";

const SidebarLink = React.forwardRef<
  HTMLAnchorElement,
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps> &
    LinkProps & {
      children?: React.ReactNode;
      active?: boolean;
    } & React.RefAttributes<HTMLAnchorElement>
>(({ className, href, ...props }, ref) => {
  const pathname = usePathname();

  const active = props.active ?? pathname === href;

  return (
    <Link
      ref={ref}
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-3 text-muted-foreground transition-all hover:text-primary",
        active && "bg-muted text-primary",
        className,
      )}
      prefetch
      {...props}
    />
  );
});

SidebarLink.displayName = "SidebarLink";

const SidebarExpandableItem = React.forwardRef<
  HTMLLIElement,
  React.HTMLAttributes<HTMLLIElement> & {
    icon: React.ReactNode;
    label: string;
    href: string;
    active?: boolean;
  }
>(({ className, icon, label, href, active, ...props }, ref) => {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = React.useState(
    pathname === href || pathname.startsWith(href),
  );

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (href !== pathname) {
      return;
    }

    event.preventDefault();
    setIsOpen(!isOpen);
  };

  React.useEffect(() => {
    setIsOpen(pathname === href || pathname.startsWith(href));
  }, [pathname, href]);

  return (
    <li ref={ref} className={cn("", className)} {...props}>
      <SidebarLink
        href={href}
        className="flex w-full"
        onClick={handleClick}
        active={active}
      >
        {icon}
        {label}
        <SidebarDropdownToggle isOpen={isOpen} setIsOpen={setIsOpen} />
      </SidebarLink>

      <nav
        className={cn("ml-6 grid items-start gap-1 py-1", !isOpen && "hidden")}
      >
        {props.children}
      </nav>
    </li>
  );
});

SidebarExpandableItem.displayName = "SidebarExpandableItem";

const SidebarDropdownToggle = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    isOpen: boolean;
    setIsOpen: (isOpen: boolean) => void;
  }
>(({ className, isOpen, setIsOpen, ...props }, ref) => {
  return (
    <div
      className={cn("flex grow justify-end", className)}
      ref={ref}
      {...props}
    >
      <Button
        size="icon"
        className="size-5 rounded-full hover:bg-primary/40 hover:text-primary-foreground"
        variant="ghost"
        onClick={(event) => {
          event.preventDefault();
          setIsOpen(!isOpen);
        }}
      >
        <ChevronDown
          className={cn(
            "size-4 transform transition-transform duration-300",
            isOpen ? "rotate-180" : "rotate-0",
          )}
        />
      </Button>
    </div>
  );
});

SidebarDropdownToggle.displayName = "SidebarDropdownToggle";

export {
  Sidebar,
  SidebarContent,
  SidebarExpandableItem,
  SidebarHeader,
  SidebarItem,
  SidebarLink,
};
