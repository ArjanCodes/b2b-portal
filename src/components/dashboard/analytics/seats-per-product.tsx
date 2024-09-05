"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "@/components/ui/chart";
import { Seat } from "@prisma/client";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  TooltipProps,
  XAxis,
  YAxis,
} from "recharts";

type Props = {
  seats: Seat[];
};

const chartConfig = {
  remaining: {
    label: "Remaining",
    color: "hsl(var(--chart-1))",
  },
  assigned: {
    label: "Assigned",
    color: "hsl(var(--chart-2))",
  },
} satisfies ChartConfig;

export const SeatsPerProduct = (props: Props) => {
  const { seats } = props;
  const courseMap = {
    "66951fb842a33dd06c85e342": "30DDC",
    "66951fb942a33dd06c85e346": "NLP",
    "66951fb942a33dd06c85e345": "TSAM",
    "66951fb842a33dd06c85e343": "TSDM",
    "66951fb842a33dd06c85e344": "MINDSET",
  };

  const initialCourseData = Object.entries(courseMap).map(
    ([productId, course]) => ({
      course,
      remaining: seats.filter(
        (seat) => seat.productId === productId && !seat.assignedAt,
      ).length,
      assigned: seats.filter(
        (seat) => seat.productId === productId && seat.assignedAt,
      ).length,
    }),
  );

  const seatsByProduct = initialCourseData
    .filter((course) => course.remaining > 0 || course.assigned > 0)
    // sort by total seats
    .sort((a, b) =>
      a.remaining + a.assigned < b.remaining + b.assigned ? 1 : -1,
    );

  const CustomTooltip = ({
    active,
    payload,
    label,
  }: TooltipProps<number, string>) => {
    if (active && payload && payload.length) {
      const remaining = payload[0].value as number;
      const assigned = payload[1].value as number;
      const total = remaining + assigned;
      return (
        <div className="rounded-lg border bg-background p-2 shadow-sm">
          <div className="font-medium">{label}</div>
          <div className="text-sm">
            <div className="flex items-center gap-2">
              <div
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: chartConfig.remaining.color }}
              ></div>
              Remaining: {remaining}
            </div>
            <div className="flex items-center gap-2">
              <div
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: chartConfig.assigned.color }}
              ></div>
              Assigned: {assigned}
            </div>
            <div className="font-semibold">Total: {total}</div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="h-full max-w-full">
      <CardHeader>
        <CardTitle>Seats per Product</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[400px]">
          <ResponsiveContainer width={"100%"} height={"100%"}>
            <ChartContainer config={chartConfig}>
              <BarChart data={seatsByProduct}>
                <XAxis dataKey="course" />
                <YAxis
                  type="number"
                  domain={[0, "dataMax"]}
                  allowDecimals={false}
                />
                <ChartTooltip cursor={false} content={<CustomTooltip />} />
                <Bar
                  dataKey="remaining"
                  fill="hsl(var(--chart-1))"
                  radius={[0, 0, 4, 4]}
                  stackId="a"
                />
                <Bar
                  dataKey="assigned"
                  fill="hsl(var(--chart-2))"
                  radius={[4, 4, 0, 0]}
                  stackId="a"
                />
                <ChartLegend
                  content={<ChartLegendContent />}
                  className="-translate-y-2 flex-wrap gap-2 [&>*]:basis-1/4 [&>*]:justify-center"
                />
              </BarChart>
            </ChartContainer>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};
