"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Seat } from "@prisma/client";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from "recharts";

type Props = {
  seats: Seat[];
};

const chartConfig = {
  total: {
    label: "Total",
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
      total: seats.filter((seat) => seat.productId === productId).length,
      assigned: seats.filter(
        (seat) => seat.productId === productId && seat.assignedAt,
      ).length,
    }),
  );

  const creditsByProduct = initialCourseData
    .filter((course) => course.total > 0)
    // sort by total seats
    .sort((a, b) => b.total - a.total);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Seats per Product</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width={"100%"} height={"100%"}>
            <ChartContainer config={chartConfig}>
              <BarChart data={creditsByProduct}>
                <XAxis dataKey="course" />
                <YAxis
                  type="number"
                  domain={[0, "dataMax"]}
                  allowDecimals={false}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent indicator="dashed" />}
                />
                <Bar dataKey="total" fill="hsl(var(--chart-1))" radius={4} />
                <Bar dataKey="assigned" fill="hsl(var(--chart-2))" radius={4} />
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
