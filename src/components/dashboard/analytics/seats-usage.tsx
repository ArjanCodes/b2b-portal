import { Card, CardContent } from "@/components/ui/card";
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
    <Card className="h-full max-w-full">
      <CardContent className="py-6">
        <div className="space-y-4">
          <div className="flex justify-between text-xl">
            <span className="font-semibold">Assigned seats:</span>
            <span className="font-semibold">
              {assignedSeatCount} / {totalCount}
            </span>
          </div>
          <Progress value={progress} className="h-4" />
          <p className="text-sm text-muted-foreground">
            {progress.toFixed(1)}% of all seats assigned
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
