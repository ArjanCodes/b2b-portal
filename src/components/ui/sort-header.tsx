import type { RowData } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { DataTableColumn } from "@/components/ui/data-table";
import { cn } from "@/lib/utils";

export function SortHeader<TData extends RowData, TValue>(props: {
  column: DataTableColumn<TData, TValue>;
  label: string;
  align?: "right" | "center";
}) {
  const { column, label, align } = props;
  const sorted = column.getIsSorted();
  const Icon =
    sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "inline-flex h-full items-center gap-1 text-xs font-semibold tracking-[0.01em] text-muted-foreground transition-colors hover:text-foreground",
        align === "right" && "w-full justify-end",
        align === "center" && "w-full justify-center",
      )}
    >
      {label}
      <Icon className={cn("size-3.5", sorted ? "" : "opacity-50")} />
    </button>
  );
}
