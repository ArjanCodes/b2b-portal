"use client";

import * as React from "react";
import { Label, Pie, PieChart } from "recharts";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Seat } from "@prisma/client";
import Link from "next/link";

const chartConfig = {
  total: {
    label: "Seats",
  },
  "30ddc": {
    label: "30DDC",
    color: "hsl(var(--chart-1))",
  },
  nlp: {
    label: "NLP",
    color: "hsl(var(--chart-2))",
  },
  tsam: {
    label: "TSAM",
    color: "hsl(var(--chart-3))",
  },
  tsdm: {
    label: "TSDM",
    color: "hsl(var(--chart-4))",
  },
  mindset: {
    label: "MINDSET",
    color: "hsl(var(--chart-5))",
  },
} satisfies ChartConfig;

export function SeatsPerCourseChart(props: { seats: Seat[] }) {
  const { seats } = props;

  const chartData = seats.reduce(
    (acc, curr) => {
      const course = acc.find((course) => course.course === curr.productId);

      if (course) {
        course.amount += 1;
      }

      return acc;
    },
    [
      {
        course: "30DDC",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb842a33dd06c85e342",
        ).length,
        fill: "hsl(var(--chart-1))",
      },
      {
        course: "NLP",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb942a33dd06c85e346",
        ).length,
        fill: "hsl(var(--chart-4))",
      },
      {
        course: "TSAM",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb942a33dd06c85e345",
        ).length,
        fill: "hsl(var(--chart-2))",
      },
      {
        course: "TSDM",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb842a33dd06c85e343",
        ).length,
        fill: "hsl(var(--chart-3))",
      },
      {
        course: "MINDSET",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb842a33dd06c85e344",
        ).length,
        fill: "hsl(var(--chart-5))",
      },
    ],
  );

  const totalSeats = React.useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.amount, 0);
  }, [chartData]);

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>Seats per course</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {totalSeats ? (
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[280px]"
          >
            <PieChart>
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Pie
                data={chartData}
                dataKey="amount"
                nameKey="course"
                innerRadius={60}
                strokeWidth={5}
              >
                <Label
                  content={({ viewBox }) => {
                    if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                      return (
                        <text
                          x={viewBox.cx}
                          y={viewBox.cy}
                          textAnchor="middle"
                          dominantBaseline="middle"
                        >
                          <tspan
                            x={viewBox.cx}
                            y={viewBox.cy}
                            className="fill-foreground text-3xl font-bold"
                          >
                            {totalSeats.toLocaleString()}
                          </tspan>
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy || 0) + 24}
                            className="fill-muted-foreground"
                          >
                            Seats
                          </tspan>
                        </text>
                      );
                    }
                  }}
                />
              </Pie>
              <ChartLegend
                content={<ChartLegendContent nameKey="course" />}
                className="-translate-y-2 flex-wrap gap-2 [&>*]:basis-1/4 [&>*]:justify-center"
              />
            </PieChart>
          </ChartContainer>
        ) : (
          <div className="flex h-[250px] flex-col items-center justify-center gap-2">
            <p className="text-lg text-white">No data available.</p>
            <p className="max-w-xs text-center text-sm text-muted-foreground">
              Purchase seats to assign them to users and courses.{" "}
            </p>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex-col gap-2">
        {totalSeats ? (
          <Button className="w-full" variant="secondary" asChild>
            <Link href="/dashboard/organization/seats">View Seats</Link>
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
}
