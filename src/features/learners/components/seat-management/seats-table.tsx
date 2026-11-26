import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SeatAccess } from "@/features/seats/components/seat-access";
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
          <TableHead className="hidden md:table-cell">Assigned</TableHead>
          <TableHead className="text-right">Access</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {seats.map((seat) => (
          <TableRow key={seat.id}>
            <TableCell className="wrap-anywhere font-medium">
              {seat.course.name}
              <div className="mt-0.5 font-normal text-muted-foreground text-xs md:hidden">
                Assigned {formatDateTimeShort(seat.assignedAt)}
              </div>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              {formatDateTimeShort(seat.assignedAt)}
            </TableCell>
            <TableCell>
              <SeatAccess
                seat={seat}
                undo={<UnassignSeat seat={seat} learnerName={learnerName} />}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
