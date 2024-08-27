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

export function SeatsPerOrganization(props: {
  chartData: { name: string; amount: number; fill: string }[];
}) {
  const totalSeats = React.useMemo(() => {
    return props.chartData.reduce((acc, curr) => acc + curr.amount, 0);
  }, [props.chartData]);

  // This is the legend data that will be used in the chart
  const legendData = props.chartData.reduce(
    (acc, curr) => {
      acc[curr.name.toLowerCase()] = {
        label: curr.name,
        color: curr.fill,
      };

      return acc;
    },
    {} as Record<string, { label: string; color: string }>,
  );

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>Seats per organization</CardTitle>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {totalSeats ? (
          <ChartContainer
            config={
              {
                total: {
                  label: "Seats",
                },
                ...legendData,
              } satisfies ChartConfig
            }
            className="mx-auto aspect-square max-h-[250px]"
          >
            <PieChart>
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Pie
                data={props.chartData}
                dataKey="amount"
                nameKey="name"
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
                content={<ChartLegendContent nameKey="name" />}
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
