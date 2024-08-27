"use client";

import * as React from "react";
import { Label, Pie, PieChart } from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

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

export function SeatsPerCourseChart(props: {
  chartData: { course: string; amount: number; fill: string }[];
}) {
  const totalSeats = React.useMemo(() => {
    return props.chartData.reduce((acc, curr) => acc + curr.amount, 0);
  }, [props.chartData]);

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
                data={props.chartData}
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
              Seats will be shown here once they are assigned to an
              organization.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
