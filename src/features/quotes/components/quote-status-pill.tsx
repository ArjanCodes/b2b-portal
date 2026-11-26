import { type PillTone, StatusPill } from "@/components/admin/list-rows";
import type { QuoteStatusLabel } from "@/features/quotes/core";

const STATUS_TONES: Record<QuoteStatusLabel, PillTone> = {
  Draft: "info",
  Open: "attention",
  Accepted: "success",
  Canceled: "neutral",
  Expired: "neutral",
};

export const QuoteStatusPill = (props: {
  status: QuoteStatusLabel;
  className?: string;
}) => (
  <StatusPill tone={STATUS_TONES[props.status]} className={props.className}>
    {props.status}
  </StatusPill>
);
