import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UnassignSeat } from "./unassign-seat";

type Props = {
  seats: {
    id: string;
    course: {
      id: string;
      name: string;
    };
    assignedAt: Date;
  }[];
};

export const SeatsTable = (props: Props) => {
  const { seats } = props;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Course</TableHead>
          <TableHead>Assigned Date</TableHead>
          <TableHead className="w-[100px]">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {seats.map((seat) => (
          <TableRow key={seat.id}>
            <TableCell className="font-medium">{seat.course.name}</TableCell>
            <TableCell>
              {new Date(seat.assignedAt).toLocaleString("en-GB", {
                timeZone: "Europe/Amsterdam",
              })}
            </TableCell>
            <TableCell>
              <UnassignSeat seat={seat} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
