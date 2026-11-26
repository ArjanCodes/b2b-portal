import type { ReactNode } from "react";
import { expiryLabel } from "@/features/seats/expiry-label";
import {
  canUndoAssignment,
  undoTimeLeftLabel,
  undoWindowHours,
} from "@/features/seats/undo-window";
import { cn } from "@/lib/utils";

type Props = {
  seat: {
    assignedAt: Date;
    expiresAt: Date | null;
  };
  undo: ReactNode;
};

export const SeatAccess = (props: Props) => {
  const { seat, undo } = props;

  const expiry = seat.expiresAt ? expiryLabel(seat.expiresAt) : null;

  if (expiry?.tone === "expired") {
    return <Label>{expiry.text}</Label>;
  }

  if (canUndoAssignment(seat.assignedAt)) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {undoTimeLeftLabel(seat.assignedAt)}
        </span>
        {undo}
      </div>
    );
  }

  if (!expiry) {
    return <Label>Lifetime access</Label>;
  }

  return (
    <Label className={cn(expiry.tone === "warning" && "text-amber-500")}>
      {expiry.text}
    </Label>
  );
};

const Label = (props: { className?: string; children: ReactNode }) => (
  <div
    className={cn(
      "whitespace-nowrap text-right text-sm text-muted-foreground",
      props.className,
    )}
  >
    {props.children}
  </div>
);

export const UndoWindowNote = () => (
  <p className="text-sm text-muted-foreground">
    You can undo this for {undoWindowHours} hours.
  </p>
);
