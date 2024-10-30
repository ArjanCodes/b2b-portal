"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Command as CommandPrimitive } from "cmdk";
import { Check } from "lucide-react";
import * as React from "react";
import { useFormContext } from "react-hook-form";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type ComboboxOption = {
  value: string;
  label: string;
};

type ComboboxFormInputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  options: ComboboxOption[];
  emptyText?: string;
};

export const ComboboxInput = React.forwardRef<
  HTMLInputElement,
  ComboboxFormInputProps
>(({ options, emptyText = "", className, ...props }, ref) => {
  const { setValue, watch } = useFormContext();
  const watchedValue = watch(props.name!);

  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    if (watchedValue) {
      const selectedOption = options.find(
        (option) => option.value === watchedValue,
      );
      setSearch(selectedOption?.label || "");
    }
  }, [watchedValue, options]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Command>
        <PopoverPrimitive.Anchor asChild>
          <CommandPrimitive.Input
            asChild
            value={search}
            onValueChange={setSearch}
            onKeyDown={(e) => setOpen(e.key !== "Escape")}
            onMouseDown={() => setOpen((open) => !!search || !open)}
            onFocus={() => setOpen(true)}
            onBlur={(e) => {
              if (!e.relatedTarget?.hasAttribute("cmdk-list")) {
                setSearch(
                  watchedValue
                    ? (options.find((d) => d.value === watchedValue)?.label ??
                        "")
                    : "",
                );
              }
            }}
          >
            <Input
              ref={ref}
              className={cn("w-[200px]", className)}
              {...props}
            />
          </CommandPrimitive.Input>
        </PopoverPrimitive.Anchor>
        {!open && <CommandList aria-hidden="true" className="hidden" />}
        <PopoverContent
          asChild
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if (
              e.target instanceof Element &&
              e.target.hasAttribute("cmdk-input")
            ) {
              e.preventDefault();
            }
          }}
          className="w-[--radix-popover-trigger-width] p-0"
        >
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onMouseDown={(e) => e.preventDefault()}
                  onSelect={(currentValue) => {
                    setValue(
                      props.name!,
                      currentValue === watchedValue ? "" : currentValue,
                      {
                        shouldValidate: true,
                        shouldDirty: true,
                        shouldTouch: true,
                      },
                    );
                    setSearch(
                      currentValue === watchedValue
                        ? ""
                        : (options.find((d) => d.value === currentValue)
                            ?.label ?? ""),
                    );
                    setOpen(false);
                  }}
                  className="px-2 py-2"
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      watchedValue === option.value
                        ? "opacity-100"
                        : "opacity-0",
                    )}
                  />
                  {option.label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </PopoverContent>
      </Command>
    </Popover>
  );
});

ComboboxInput.displayName = "ComboboxFormInput";
