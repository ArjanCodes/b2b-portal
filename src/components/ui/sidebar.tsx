"use client";

import { ChevronDown } from "lucide-react";
import Link, { type LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { cn } from "@/lib/utils";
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
        "flex h-14 items-center border-b px-4 md:h-16 md:px-6",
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
      className={cn("h-full min-h-0 flex-1 overflow-y-auto", className)}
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
      highlightSublinks?: boolean;
      isActive?: boolean;
    } & React.RefAttributes<HTMLAnchorElement>
>(({ className, href, highlightSublinks, isActive, ...props }, ref) => {
  const pathname = usePathname();

  const active =
    isActive !== undefined
      ? isActive
      : highlightSublinks
        ? pathname.startsWith(href.toString())
        : pathname === href;

  return (
    <Link
      ref={ref}
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-3 text-muted-foreground transition-all hover:bg-muted/60 hover:text-primary focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
        active && "bg-muted text-primary",
        className,
      )}
      prefetch={true}
      data-active={active}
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
    isActive?: boolean;
  }
>(({ className, icon, label, href, isActive = false, ...props }, ref) => {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = React.useState(true);

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (href !== pathname) {
      return;
    }

    event.preventDefault();
    setIsOpen(!isOpen);
  };

  return (
    <li ref={ref} className={cn("", className)} {...props}>
      <div className="flex items-center gap-1">
        <SidebarLink
          href={href}
          className="flex min-w-0 flex-1"
          onClick={handleClick}
          isActive={pathname === href && isActive}
        >
          {icon}
          {label}
        </SidebarLink>
        <SidebarDropdownToggle
          label={label}
          isOpen={isOpen}
          setIsOpen={setIsOpen}
        />
      </div>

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
  HTMLButtonElement,
  Omit<React.ComponentPropsWithoutRef<typeof Button>, "children"> & {
    label: string;
    isOpen: boolean;
    setIsOpen: (isOpen: boolean) => void;
  }
>(({ className, label, isOpen, setIsOpen, ...props }, ref) => {
  return (
    <Button
      ref={ref}
      type="button"
      size="icon"
      aria-label={`Toggle ${label} menu`}
      aria-expanded={isOpen}
      className={cn(
        "mr-2 size-7 shrink-0 rounded-full text-muted-foreground hover:bg-muted/60 hover:text-primary",
        className,
      )}
      variant="ghost"
      onClick={() => setIsOpen(!isOpen)}
      {...props}
    >
      <ChevronDown
        className={cn(
          "size-4 transform transition-transform duration-300",
          isOpen ? "rotate-180" : "rotate-0",
        )}
      />
    </Button>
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
