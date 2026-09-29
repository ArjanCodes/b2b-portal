import type { LucideIcon } from "lucide-react";

const className =
  "inline-flex h-8 items-center rounded-lg border border-transparent bg-transparent px-[7px] text-[13px] font-medium whitespace-nowrap text-muted-foreground disabled:pointer-events-none disabled:opacity-40";

const Content = ({
  icon: Icon,
  label,
}: {
  icon: LucideIcon;
  label: string;
}) => (
  <>
    <Icon className="size-4" />
    <span data-label className="grid grid-cols-[0fr]">
      <span className="min-w-0 -translate-x-1.5 overflow-hidden leading-4 opacity-0">
        {label}
      </span>
    </span>
  </>
);

export function RowAction({
  icon,
  label,
  ariaLabel,
  danger,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  ariaLabel?: string;
  danger?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-expand
      data-danger={danger || undefined}
      aria-label={ariaLabel ?? label}
      onClick={onClick}
      disabled={disabled}
      className={className}
    >
      <Content icon={icon} label={label} />
    </button>
  );
}

export function RowActionLink({
  icon,
  label,
  ariaLabel,
  href,
  ...props
}: Omit<React.ComponentProps<"a">, "children"> & {
  icon: LucideIcon;
  label: string;
  ariaLabel?: string;
}) {
  return (
    <a
      target="_blank"
      rel="noreferrer"
      {...props}
      href={href}
      data-expand
      aria-label={ariaLabel ?? label}
      className={className}
    >
      <Content icon={icon} label={label} />
    </a>
  );
}
