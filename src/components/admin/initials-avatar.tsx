import { initials } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";

export function InitialsAvatar({
  name,
  invited,
}: {
  name: string;
  invited?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold",
        invited
          ? "border border-dashed border-input bg-transparent text-muted-foreground"
          : "bg-muted-foreground/15 text-secondary-foreground",
      )}
    >
      {initials(name)}
    </span>
  );
}
