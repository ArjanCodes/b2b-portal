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
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Organization } from "@prisma/client";
import { Check, ChevronsUpDown } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

type Props = {
  organizations: Organization[];
};

export const OrganizationsDropdown = (props: Props) => {
  const { organizations } = props;
  const searchParams = useSearchParams();
  const { replace } = useRouter();

  const [orgOpen, setOrgOpen] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState<string>(
    searchParams.get("organization")?.toString() || "",
  );

  const handleOrgSelect = (orgId?: string) => {
    const params = new URLSearchParams(searchParams);
    if (orgId) {
      params.set("organization", orgId);
    } else {
      params.delete("organization");
    }

    replace(`/dashboard/admin?${params.toString()}`);

    setSelectedOrg(orgId || "");
    setOrgOpen(false);
  };

  return (
    <div className="grid gap-3">
      <Label>Organization</Label>
      <Popover open={orgOpen} onOpenChange={setOrgOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={orgOpen}
            className="w-full justify-between"
          >
            {selectedOrg
              ? organizations.find((org) => org.id === selectedOrg)?.name
              : "Select organization..."}
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-full p-0" align="start">
          <Command>
            <CommandInput placeholder="Search organizations..." />
            <CommandEmpty>No organization found.</CommandEmpty>
            <CommandGroup>
              <CommandList>
                {organizations.map((org) => (
                  <CommandItem
                    key={org.id}
                    value={org.id}
                    onSelect={(currentValue) => {
                      handleOrgSelect(
                        currentValue === selectedOrg ? "" : currentValue,
                      );
                    }}
                    className="px-2"
                  >
                    <Check
                      className={cn(
                        "mr-2 h-4 w-4",
                        selectedOrg === org.id ? "opacity-100" : "opacity-0",
                      )}
                    />
                    {org.name}
                  </CommandItem>
                ))}
              </CommandList>
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
};
