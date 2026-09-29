"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FilterTrigger } from "@/components/admin/filter-menu";
import { listHref } from "@/components/admin/list";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type Props = {
  options: { id: string; name: string }[];
  selected?: string;
  pathname: string;
  status?: string;
  pageSize?: number;
};

export const OrganizationFilter = (props: Props) => {
  const { options, selected, pathname, status, pageSize } = props;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.id === selected);

  const select = (id: string) => {
    setOpen(false);
    router.replace(
      listHref(pathname, {
        status,
        organization: id === selected ? undefined : id,
        pageSize,
      }),
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <FilterTrigger label="Organization" value={current?.name ?? "All"} />
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command>
          <CommandInput placeholder="Organization" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="all"
                className="px-2"
                onSelect={() => selected && select(selected)}
                disabled={!selected}
              >
                <span className="mr-2 size-4" />
                All organizations
              </CommandItem>
              {options.map((option) => {
                const isSelected = option.id === selected;

                return (
                  <CommandItem
                    key={option.id}
                    value={option.id}
                    keywords={[option.name]}
                    className="px-2"
                    onSelect={() => select(option.id)}
                  >
                    <div
                      className={cn(
                        "mr-2 flex size-4 items-center justify-center rounded-sm border border-primary",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "opacity-50 [&_svg]:invisible",
                      )}
                    >
                      <Check />
                    </div>
                    <span className="truncate">{option.name}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
