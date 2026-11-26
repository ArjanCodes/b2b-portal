import { Loader2, type LucideIcon } from "lucide-react";

const className =
  "inline-flex h-8 items-center rounded-lg border border-transparent bg-transparent px-[7px] text-[13px] font-medium whitespace-nowrap text-muted-foreground disabled:pointer-events-none disabled:opacity-40";

const Content = ({
  icon: Icon,
  label,
  busy,
}: {
  icon: LucideIcon;
  label: string;
  busy?: boolean;
}) => (
  <>
    {busy ? (
      <Loader2 className="size-4 animate-spin" />
    ) : (
      <Icon className="size-4" />
    )}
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
  busy,
  ...props
}: Omit<React.ComponentProps<"button">, "children"> & {
  icon: LucideIcon;
  label: string;
  ariaLabel?: string;
  danger?: boolean;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      data-expand
      data-danger={danger || undefined}
      aria-label={ariaLabel ?? label}
      aria-busy={busy || undefined}
      {...props}
      className={className}
    >
      <Content icon={icon} label={label} busy={busy} />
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
