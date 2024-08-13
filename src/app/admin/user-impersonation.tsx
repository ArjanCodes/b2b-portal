"use client";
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
import { cn } from "@/lib/utils";
import { User } from "@prisma/client";
import { Check, ChevronsUpDown, UserCheck } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { impersonateUser } from "./action";

type Props = {
  users: User[];
};

export const UserImpersonation = (props: Props) => {
  const { users } = props;

  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  const { executeAsync } = useAction(impersonateUser);

  const handleImpersonation = async (userId: string) => {
    const user = users.find((u) => u.id === userId);
    await executeAsync({
      userId: user?.id || "",
    });
  };

  return (
    <div className="grid gap-4">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-fit justify-between"
          >
            {value
              ? users.find((user) => user.id === value)?.name ||
                "Select user..."
              : "Select user..."}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-full p-0">
          <Command>
            <CommandInput placeholder="Search users..." />
            <CommandEmpty>No user found.</CommandEmpty>
            <CommandGroup>
              <CommandList>
                {users.map((user) => (
                  <CommandItem
                    key={user.id}
                    onSelect={(currentValue) => {
                      setValue(currentValue === value ? "" : user.id);
                      setOpen(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        value === user.id ? "opacity-100" : "opacity-0",
                      )}
                    />
                    {user.name}
                    <span className="ml-2 text-sm text-muted-foreground">
                      {user.email}
                    </span>
                  </CommandItem>
                ))}
              </CommandList>
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>
      <Button
        onClick={() => handleImpersonation(value)}
        disabled={!value}
        className="w-fit"
      >
        <UserCheck className="mr-2 h-4 w-4" />
        Impersonate User
      </Button>
    </div>
  );
};
