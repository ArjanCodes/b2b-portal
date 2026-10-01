import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AssignmentStatus } from "@/features/seats/components/assignment-status";
import { isSeatExpired } from "@/features/seats/term";
import { formatDateTimeShort } from "@/lib/helpers/date";
import { UnassignSeat } from "./unassign-seat";

export type LearnerSeat = {
  id: string;
  course: {
    id: string;
    name: string;
  };
  assignedAt: Date;
  durationDays: number | null;
  expiresAt: Date | null;
};

type Props = {
  learnerName: string;
  seats: LearnerSeat[];
};

export const SeatsTable = (props: Props) => {
  const { learnerName, seats } = props;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Course</TableHead>
          <TableHead>Assigned</TableHead>
          <TableHead className="text-right">
            <span className="sr-only">Status</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {seats.map((seat) => (
          <TableRow key={seat.id}>
            <TableCell className="font-medium">{seat.course.name}</TableCell>
            <TableCell>{formatDateTimeShort(seat.assignedAt)}</TableCell>
            <TableCell>
              {isSeatExpired(seat) ? (
                <div className="text-right text-sm text-muted-foreground">
                  Expired
                </div>
              ) : (
                <AssignmentStatus
                  assignedAt={seat.assignedAt}
                  durationDays={seat.durationDays}
                  undo={<UnassignSeat seat={seat} learnerName={learnerName} />}
                />
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
