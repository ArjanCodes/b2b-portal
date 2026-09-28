"use client";

import { Check, ChevronDown } from "lucide-react";
import { type ComponentProps, useState } from "react";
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
import { COUNTRIES, getCountry } from "@/config/countries";
import { cn } from "@/lib/utils";

type CountryDropdownProps = Omit<
  ComponentProps<"button">,
  "value" | "onChange"
> & {
  value?: string;
  onChange?: (code: string) => void;
  placeholder?: string;
};

export function CountryDropdown({
  value,
  onChange,
  placeholder = "Select a country",
  disabled,
  className,
  ...props
}: CountryDropdownProps) {
  const [open, setOpen] = useState(false);
  const selected = value ? getCountry(value) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
          {...props}
        >
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              <span aria-hidden>{selected.flag}</span>
              <span className="truncate">{selected.name}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="min-w-(--radix-popper-anchor-width) p-0"
      >
        <Command>
          <CommandInput placeholder="Search country..." />
          <CommandList className="max-h-[270px]">
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup>
              {COUNTRIES.map((country) => (
                <CommandItem
                  key={country.code}
                  value={country.name}
                  keywords={[country.code]}
                  onSelect={() => {
                    onChange?.(country.code);
                    setOpen(false);
                  }}
                  className="gap-2 px-2"
                >
                  <span aria-hidden className="text-base">
                    {country.flag}
                  </span>
                  <span className="truncate">{country.name}</span>
                  <span className="ml-auto text-xs text-muted-foreground">
                    {country.code}
                  </span>
                  <Check
                    className={cn(
                      "size-4 shrink-0",
                      selected?.code !== country.code && "invisible",
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
