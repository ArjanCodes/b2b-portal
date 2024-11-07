"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Command as CommandPrimitive } from "cmdk";
import { Check, Plus } from "lucide-react";
import * as React from "react";
import { useFormContext } from "react-hook-form";

import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Learner } from "@prisma/client";

type LearnerComboboxFormInputProps =
  React.InputHTMLAttributes<HTMLInputElement> & {
    learners?: Learner[];
    emptyText?: string;
    onCreateNew?: () => void;
  };

export const LearnerComboboxInput = React.forwardRef<
  HTMLInputElement,
  LearnerComboboxFormInputProps
>(({ learners, emptyText = "", className, onCreateNew, ...props }, ref) => {
  const { setValue, watch } = useFormContext();
  const watchedValue = watch(props.name!);

  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const options = React.useMemo(() => {
    return (
      learners?.map((learner) => ({
        value: learner.name,
        label: learner.name,
        email: learner.email,
      })) ?? []
    );
  }, [learners]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Command
        filter={(value, search, keywords) => {
          const extendValue = value + " " + (keywords || []).join(" ");
          if (extendValue.toLowerCase().includes(search.toLowerCase()))
            return 1;
          return 0;
        }}
      >
        <PopoverPrimitive.Anchor asChild>
          <CommandPrimitive.Input
            asChild
            value={search}
            onValueChange={setSearch}
            onKeyDown={(e) => {
              // When the search field is empty, we want to close the list
              setOpen(search.length > 0 || e.key !== "Escape");
            }}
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
            {search && (
              <CommandGroup>
                <CommandItem
                  className="p-2"
                  onMouseDown={(e) => e.preventDefault()}
                  onSelect={onCreateNew}
                >
                  <Plus className={cn("mr-2 size-4")} />
                  Create new learner for {search}
                </CommandItem>
              </CommandGroup>
            )}

            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  keywords={[option.label, option.email]}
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
                  className="p-2"
                >
                  <Check
                    className={cn(
                      "mr-2 size-4",
                      watchedValue === option.value
                        ? "opacity-100"
                        : "opacity-0",
                    )}
                  />
                  <div className="space-x-1">
                    <span>{option.label}</span>
                    <span>-</span>
                    <span className="text-xs">{option.email}</span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </PopoverContent>
      </Command>
    </Popover>
  );
});

LearnerComboboxInput.displayName = "LearnerComboboxInput";
