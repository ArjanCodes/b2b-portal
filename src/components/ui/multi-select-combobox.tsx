// export function MultiSelectCombobox({
//   options,
//   selected,
//   onChange,
//   placeholder = "Select items...",
// }: MultiSelectComboboxProps) {
//   const [open, setOpen] = React.useState(false);
//   const [inputValue, setInputValue] = React.useState("");
//   const inputRef = React.useRef<HTMLInputElement>(null);

//   const handleUnselect = (item: string) => {
//     onChange(selected.filter((i) => i !== item));
//   };

//   const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
//     if (e.key === "Backspace" && !inputValue && selected.length > 0) {
//       handleUnselect(selected[selected.length - 1]);
//     }
//   };

//   return (
//     <Popover open={open} onOpenChange={setOpen}>
//       <PopoverTrigger asChild>
//         <div
//           className="relative flex w-full items-center justify-end rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-within:ring-1 focus-within:ring-ring focus-within:ring-offset-1"
//           role="combobox"
//           aria-expanded={open}
//           onClick={() => inputRef.current?.focus()}
//           onKeyDown={handleKeyDown}
//         >
//           <div className="flex grow gap-1 overflow-x-auto">
//             {selected.map((item) => (
//               <Badge
//                 variant="secondary"
//                 key={item}
//                 className="mr-1 py-0 text-center"
//               >
//                 {options.find((option) => option.value === item)?.label}
//                 <button
//                   className="ml-1 rounded-full outline-none ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2"
//                   onKeyDown={(e) => {
//                     if (e.key === "Enter") {
//                       handleUnselect(item);
//                     }
//                   }}
//                   onMouseDown={(e) => {
//                     e.preventDefault();
//                     e.stopPropagation();
//                   }}
//                   onClick={() => handleUnselect(item)}
//                 >
//                   <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
//                 </button>
//               </Badge>
//             ))}
//             <Input
//               ref={inputRef}
//               value={inputValue}
//               onChange={(e) => setInputValue(e.target.value)}
//               className="flex-1 border-0 bg-transparent p-0 placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
//               placeholder={selected.length === 0 ? placeholder : ""}
//             />
//           </div>
//           <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
//         </div>
//       </PopoverTrigger>
//       <PopoverContent className="w-full p-0">
//         <Command>
//           <CommandInput
//             placeholder="Search..."
//             value={inputValue}
//             onValueChange={setInputValue}
//           />
//           <CommandEmpty>No item found.</CommandEmpty>
//           <CommandGroup className="max-h-64 overflow-auto">
//             {options.map((option) => (
//               <CommandItem
//                 key={option.value}
//                 onSelect={() => {
//                   onChange(
//                     selected.includes(option.value)
//                       ? selected.filter((item) => item !== option.value)
//                       : [...selected, option.value],
//                   );
//                   setInputValue("");
//                 }}
//               >
//                 <Check
//                   className={cn(
//                     "mr-2 h-4 w-4",
//                     selected.includes(option.value)
//                       ? "opacity-100"
//                       : "opacity-0",
//                   )}
//                 />
//                 {option.label}
//               </CommandItem>
//             ))}
//           </CommandGroup>
//         </Command>
//       </PopoverContent>
//     </Popover>
//   );
// }

"use client";

import { X } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { Command as CommandPrimitive } from "cmdk";

export type Option = {
  label: string;
  value: string;
};

interface MultiSelectComboboxProps {
  options: Option[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
}

export function MultiSelectCombobox({
  options,
  selected,
  onChange,
  placeholder = "Select items...",
}: MultiSelectComboboxProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [open, setOpen] = React.useState(false);
  const [inputValue, setInputValue] = React.useState("");

  const handleUnselect = React.useCallback((item: string) => {
    onChange(selected.filter((i) => i !== item));
  }, []);

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const input = inputRef.current;
      if (input) {
        if (
          (e.key === "Delete" || e.key === "Backspace") &&
          selected.length > 0
        ) {
          if (selected.length > 0) {
            handleUnselect(selected[selected.length - 1]);
          }
        }
        // This is not a default behaviour of the <input /> field
        if (e.key === "Escape") {
          input.blur();
        }
      }
    },
    [],
  );

  const selectables = React.useMemo(() => {
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(inputValue.toLowerCase()) &&
        !selected.includes(option.value),
    );
  }, [options, selected, inputValue]);

  return (
    <Command
      onKeyDown={handleKeyDown}
      className="overflow-visible bg-transparent"
    >
      <div className="group rounded-md border border-input px-3 py-2 text-sm ring-offset-background focus-within:ring-1 focus-within:ring-ring focus-within:ring-offset-1">
        <div className="flex gap-1 overflow-x-auto">
          {selected.map((item) => {
            return (
              <Badge key={item} variant="secondary" className="flex-shrink-0">
                {options.find((option) => option.value === item)?.label}
                <button
                  className="ml-1 rounded-full outline-none ring-offset-background focus:ring-1 focus:ring-ring focus:ring-offset-1"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleUnselect(item);
                    }
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onClick={() => handleUnselect(item)}
                >
                  <X className="h-3 w-3 text-muted-foreground hover:text-foreground" />
                </button>
              </Badge>
            );
          })}
          <CommandPrimitive.Input
            ref={inputRef}
            value={inputValue}
            onValueChange={setInputValue}
            onBlur={() => setOpen(false)}
            onFocus={() => setOpen(true)}
            placeholder={selected.length === 0 ? placeholder : undefined}
            className="ml-2 flex-1 bg-transparent outline-none placeholder:text-muted-foreground"
          />
        </div>
      </div>
      <div className={cn("relative", open ? "top-2" : "top-0")}>
        <CommandList>
          {open && selectables.length > 0 ? (
            <div className="absolute top-0 z-10 w-full rounded-md border bg-popover text-popover-foreground shadow-md outline-none animate-in">
              <CommandGroup className="h-full overflow-auto">
                {selectables.map((option) => {
                  return (
                    <CommandItem
                      key={option.value}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onSelect={() => {
                        onChange(
                          selected.includes(option.value)
                            ? selected.filter((item) => item !== option.value)
                            : [...selected, option.value],
                        );
                        setInputValue("");
                      }}
                      className={"cursor-pointer px-2"}
                    >
                      {option.label}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </div>
          ) : null}
        </CommandList>
      </div>
    </Command>
  );
}
