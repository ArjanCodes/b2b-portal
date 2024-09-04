import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Seat } from "@prisma/client";

type Props = {
  seats: Seat[];
};

export const SeatsUsage = (props: Props) => {
  const { seats } = props;

  const totalCount = seats.length;
  const assignedSeatCount = seats.filter((seat) => seat.assignedAt).length;

  const progress = (assignedSeatCount / totalCount) * 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Total Seats Usage</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <div className="flex justify-between">
            <span>Used seats:</span>
            <span className="font-semibold">
              {assignedSeatCount} / {totalCount}
            </span>
          </div>
          <Progress value={progress} className="h-2" />
          <p className="text-sm text-muted-foreground">
            {progress.toFixed(1)}% of total seats used
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
