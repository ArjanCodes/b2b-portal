"use client";

import type { LucideIcon } from "lucide-react";

export function RowAction({
  icon: Icon,
  label,
  danger,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  danger?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-expand
      data-danger={danger || undefined}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-8 items-center rounded-lg border border-transparent bg-transparent px-[7px] text-[13px] font-medium whitespace-nowrap text-muted-foreground disabled:pointer-events-none disabled:opacity-40"
    >
      <Icon className="size-4" />
      <span
        data-label
        className="block h-4 max-w-0 overflow-hidden leading-4 opacity-0"
      >
        {label}
      </span>
    </button>
  );
}
