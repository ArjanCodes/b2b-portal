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
  assigned: {
    label: "Assigned",
    color: "hsl(var(--chart-1))",
  },
  remaining: {
    label: "Remaining",
    color: "hsl(var(--chart-2))",
  },
} satisfies ChartConfig;

export function SeatsOverview(props: {
  // chartData: { title: string; amount: number; fill: string }[];
  seats: Seat[];
}) {
  const { seats } = props;

  const { assigned, remaining } = seats.reduce(
    (acc, seat) => {
      if (seat.assignedAt) {
        acc.assigned += 1;
      } else {
        acc.remaining += 1;
      }
      return acc;
    },
    { assigned: 0, remaining: 0 },
  );

  const chartData = [
    {
      title: "Assigned",
      amount: assigned,
      fill: "hsl(var(--chart-1))",
    },
    {
      title: "Remaining",
      amount: remaining,
      fill: "hsl(var(--chart-2))",
    },
  ];

  const totalSeats = React.useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.amount, 0);
  }, [chartData]);

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>Seats overview</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {totalSeats ? (
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[250px]"
          >
            <PieChart>
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Pie
                data={chartData}
                dataKey="amount"
                nameKey="title"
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
                content={<ChartLegendContent nameKey="title" />}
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
