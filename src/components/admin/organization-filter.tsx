"use client";

import { Check, PlusCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { listHref } from "@/components/admin/list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

type Props = {
  options: { id: string; name: string }[];
  selected?: string;
  pathname: string;
  status?: string;
};

export const OrganizationFilter = (props: Props) => {
  const { options, selected, pathname, status } = props;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.id === selected);

  const select = (id: string) => {
    setOpen(false);
    router.replace(
      listHref(pathname, {
        status,
        organization: id === selected ? undefined : id,
      }),
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="border-dashed">
          <PlusCircle className="size-4" />
          Organization
          {current ? (
            <>
              <Separator orientation="vertical" className="mx-1 h-4" />
              <Badge
                variant="secondary"
                className="max-w-40 truncate rounded-sm px-1 font-normal"
              >
                {current.name}
              </Badge>
            </>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-0" align="start">
        <Command>
          <CommandInput placeholder="Organization" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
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
