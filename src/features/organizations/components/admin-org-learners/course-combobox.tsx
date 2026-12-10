"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { FilterTrigger } from "@/components/admin/filter-menu";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { DataTableInstance } from "@/components/ui/data-table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  type CourseFilter,
  countLearnersByCourse,
} from "@/features/learners/course-filter";
import { cn } from "@/lib/utils";
import type { TableLearner } from "./table";

const NO_SEAT_LABEL = "No seat yet";

const Option = (props: {
  label: string;
  count: number;
  selected: boolean;
  onSelect: () => void;
}) => (
  <CommandItem
    value={props.label}
    onSelect={props.onSelect}
    className={cn("gap-2 px-2", props.selected && "font-semibold")}
  >
    <Check className={cn("size-4 shrink-0", !props.selected && "invisible")} />
    <span className="truncate">{props.label}</span>
    <span className="ml-auto text-xs text-muted-foreground tabular-nums">
      {props.count}
    </span>
  </CommandItem>
);

export function CourseCombobox(props: {
  table: DataTableInstance<TableLearner>;
}) {
  const { table } = props;
  const [open, setOpen] = useState(false);
  const column = table.getColumn("courses");
  const filter = column?.getFilterValue() as CourseFilter | undefined;
  const counts = countLearnersByCourse(
    table.getCoreRowModel().rows.map((row) => row.original),
  );

  const select = (next: CourseFilter | undefined) => {
    column?.setFilterValue(next);
    table.setPageIndex(0);
    setOpen(false);
  };

  const selectedLabel =
    filter === undefined
      ? "All"
      : filter.kind === "none"
        ? NO_SEAT_LABEL
        : filter.name;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FilterTrigger label="Course" value={selectedLabel} />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[300px] rounded-[10px] border-input bg-card p-0 shadow"
      >
        <Command>
          <CommandInput placeholder="Search courses" />
          <CommandList>
            <CommandEmpty>No courses found.</CommandEmpty>
            <CommandGroup>
              <Option
                label="All courses"
                count={counts.total}
                selected={filter === undefined}
                onSelect={() => select(undefined)}
              />
              {counts.courses.map((course) => (
                <Option
                  key={course.name}
                  label={course.name}
                  count={course.count}
                  selected={
                    filter?.kind === "course" && filter.name === course.name
                  }
                  onSelect={() => select({ kind: "course", name: course.name })}
                />
              ))}
              <Option
                label={NO_SEAT_LABEL}
                count={counts.noSeat}
                selected={filter?.kind === "none"}
                onSelect={() => select({ kind: "none" })}
              />
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
