"use client";

import { impersonateUser } from "@/actions/admin/impersonation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Organization, User } from "@prisma/client";
import { Check, ChevronsUpDown, Loader2Icon, UserCheck } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
type Props = {
  organizations: Organization[];
  users: User[];
};

export function ImpersonationForm(props: Props) {
  const { organizations, users } = props;

  const [selectedOrg, setSelectedOrg] = useState<string>("");
  const [selectedUser, setSelectedUser] = useState<string>("");
  const [orgOpen, setOrgOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(impersonateUser, {
    onSuccess: () => {
      toast.success("Impersonating user:" + selectedUser);
    },
    onError: ({ error }) => {
      toast.error(
        error.fetchError || error.serverError || "Failed to impersonate user",
      );
    },
  });

  const handleImpersonation = async (userId: string) => {
    const user = users.find((u) => u.id === userId);
    await executeAsync({
      userId: user?.id || "",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>User Impersonation</CardTitle>
        <CardDescription>
          Select an organization and user to impersonate.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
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
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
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
                          onSelect={() => {
                            setSelectedOrg(
                              org.id === selectedOrg ? "" : org.id,
                            );
                            setSelectedUser("");
                            setOrgOpen(false);
                          }}
                          className="px-2"
                        >
                          <Check
                            className={cn(
                              "mr-2 size-4",
                              selectedOrg === org.id
                                ? "opacity-100"
                                : "opacity-0",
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

          <div className="grid gap-3">
            <Label>User</Label>
            <Popover open={userOpen} onOpenChange={setUserOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  aria-expanded={userOpen}
                  className="w-full justify-between"
                  disabled={!selectedOrg}
                >
                  {selectedUser
                    ? users.find((user) => user.id === selectedUser)?.name
                    : "Select user..."}
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-full p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search users..." />
                  <CommandEmpty>No user found.</CommandEmpty>
                  <CommandGroup>
                    <CommandList>
                      {users
                        .filter((user) => user.organizationId === selectedOrg)
                        .map((user) => (
                          <CommandItem
                            key={user.id}
                            onSelect={() => {
                              setSelectedUser(
                                user.id === selectedUser ? "" : user.id,
                              );
                              setUserOpen(false);
                            }}
                            className="px-2"
                          >
                            <Check
                              className={cn(
                                "mr-2 size-4",
                                selectedUser === user.id
                                  ? "opacity-100"
                                  : "opacity-0",
                              )}
                            />
                            <div>
                              <div>{user.name}</div>
                              <div className="text-xs text-muted-foreground dark:text-gray-500">
                                {user.email}
                              </div>
                            </div>
                          </CommandItem>
                        ))}
                    </CommandList>
                  </CommandGroup>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <Button
            onClick={() => handleImpersonation(selectedUser)}
            disabled={!selectedUser || isExecuting}
            className="w-fit"
          >
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : (
              <UserCheck className="mr-2 size-4" />
            )}
            Impersonate User
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
