"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export const filterTriggerClassName =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-input bg-transparent px-3 text-sm transition-[background-color,transform] duration-150 ease-out hover:bg-muted-foreground/8 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring";

export function FilterTrigger({
  label,
  value,
  className,
  ref,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  value: string;
} & { ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      className={cn(filterTriggerClassName, className)}
      {...props}
    >
      <span className="text-muted-foreground">{label} ·</span>
      <span className="max-w-48 truncate font-medium">{value}</span>
      <ChevronDown className="size-3.5 text-muted-foreground" />
    </button>
  );
}

type Option = { href: string; label: string; isActive: boolean };

export const FilterMenu = (props: {
  label: string;
  value: string;
  options: Option[];
}) => (
  <DropdownMenu modal={false}>
    <DropdownMenuTrigger asChild>
      <FilterTrigger label={props.label} value={props.value} />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="min-w-40">
      {props.options.map((option) => (
        <DropdownMenuItem key={option.href} asChild>
          <Link
            href={option.href}
            aria-current={option.isActive ? "page" : undefined}
            className={cn(option.isActive && "font-semibold")}
          >
            {option.label}
          </Link>
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
