import { CalendarClockIcon, InfinityIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { termLabel } from "@/features/seats/term-label";

type Props = {
  durationDays: number | null;
};

export const TermBadge = (props: Props) => {
  const { durationDays } = props;

  const infinite = durationDays === null;

  return (
    <Badge
      variant={infinite ? "secondary" : "outline"}
      className="gap-1 font-normal"
    >
      {infinite ? (
        <InfinityIcon className="size-3" />
      ) : (
        <CalendarClockIcon className="size-3" />
      )}
      {termLabel(durationDays)}
    </Badge>
  );
};
