"use client";

import { logoutAction } from "@/actions/auth/logout";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { config } from "@/config";
import { Loader2Icon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

export const AvatarMenu = (props: {
  name: string;
  email: string;
  isSysAdmin?: boolean;
}) => {
  const { name, email, isSysAdmin } = props;

  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("");

  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const { executeAsync, isExecuting } = useAction(logoutAction, {
    onSuccess: () => {
      toast.success("Logged out successfully");
    },
    onError: ({ error }) => {
      toast.error(error.serverError || "Failed to logout");
    },
    onSettled: () => {
      setIsDialogOpen(false);
    },
  });

  return (
    <form
      action={async () => {
        await executeAsync();
      }}
      id="logout-form"
    >
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full text-primary hover:text-primary focus-visible:ring-primary"
            >
              <Avatar className="size-9">
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="sr-only">Toggle user menu</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{name}</p>
                <p className="text-xs leading-none text-muted-foreground">
                  {email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link prefetch={true} href="/dashboard/profile">
                Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link prefetch={true} href={`mailto:${config.supportEmail}`}>
                Support
              </Link>
            </DropdownMenuItem>
            {isSysAdmin ? (
              <DropdownMenuItem asChild>
                <Link prefetch={true} href="/admin">
                  System admin
                </Link>
              </DropdownMenuItem>
            ) : null}

            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <DialogTrigger className="w-full">Logout</DialogTrigger>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Are you sure you want to logout?</DialogTitle>
            <DialogDescription>
              Any unsaved changes will be lost.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>

            <Button form="logout-form" type="submit" disabled={isExecuting}>
              {isExecuting ? (
                <Loader2Icon className="mr-2 size-4 animate-spin" />
              ) : null}
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
};
