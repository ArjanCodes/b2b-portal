import type { ReactNode } from "react";
import { termLabel } from "@/features/seats/term-label";
import {
  canUndoAssignment,
  undoTimeLeftLabel,
  undoWindowHours,
} from "@/features/seats/undo-window";

type Props = {
  assignedAt: Date;
  durationDays: number | null;
  undo: ReactNode;
};

export const AssignmentStatus = (props: Props) => {
  const { assignedAt, durationDays, undo } = props;

  if (!canUndoAssignment(assignedAt)) {
    return (
      <div className="text-right text-sm text-muted-foreground">
        {termLabel(durationDays)}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <span className="whitespace-nowrap text-sm text-muted-foreground">
        {undoTimeLeftLabel(assignedAt)}
      </span>
      {undo}
    </div>
  );
};

export const UndoWindowNote = () => (
  <p className="text-sm text-muted-foreground">
    You can undo this for {undoWindowHours} hours.
  </p>
);
