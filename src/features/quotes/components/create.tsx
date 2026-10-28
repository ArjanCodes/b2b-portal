"use client";

import type { Course } from "@prisma/client";
import {
  CheckIcon,
  ChevronsUpDownIcon,
  Loader2Icon,
  PlusIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { config } from "@/config";
import { createQuoteAction } from "@/features/quotes/actions";
import { createQuoteSchema } from "@/features/quotes/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/utils";

type Props = {
  courses: Course[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} & (
  | { organizationId: string; organizations?: never }
  | { organizationId?: string; organizations: { id: string; name: string }[] }
);

export const CreateQuote = (props: Props) => {
  const { organizationId, organizations, courses, open, onOpenChange } = props;

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = open ?? internalOpen;
  const setIsOpen = onOpenChange ?? setInternalOpen;
  const router = useRouter();

  const { form, onSubmit, isExecuting } = useActionForm(
    createQuoteSchema,
    createQuoteAction,
    {
      mode: "onChange",
      defaultValues: {
        organizationId: organizationId ?? "",
        stripeProductId: courses[0]?.stripeProductId ?? "",
        quantity: 1,
        reference: "",
        promoCode: "",
        expiresInDays: 30,
      },
      successMessage: "Quote created successfully",
      errorMessage: "An error occurred while creating the quote",
      persistErrorToast: true,
      onSuccess: ({ form }) => {
        setIsOpen(false);
        form.reset();
        router.refresh();
      },
    },
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {isControlled ? null : (
        <DialogTrigger asChild>
          <Button>
            <PlusIcon className="mr-2 size-4" />
            New quote
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Create a quote</DialogTitle>
          <DialogDescription>
            Select a course and the number of seats to quote. Accepting the
            quote later generates an invoice.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={onSubmit} className="space-y-4" id="create-quote">
            {organizations ? (
              <FormField
                control={form.control}
                name="organizationId"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Organization</FormLabel>
                    <OrganizationPicker
                      organizations={organizations}
                      value={field.value}
                      onChange={field.onChange}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            <FormField
              control={form.control}
              name="stripeProductId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Course</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a course" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem
                          key={course.id}
                          value={course.stripeProductId}
                        >
                          {course.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Quantity</FormLabel>
                  <FormControl>
                    <Input type="number" min={1} max={100} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="reference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reference (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Customer PO reference" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {config.featureFlags.promoCodeEnabled ? (
              <FormField
                control={form.control}
                name="promoCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Promo code (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            <FormField
              control={form.control}
              name="expiresInDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Expires in days</FormLabel>
                  <FormControl>
                    <Input type="number" min={1} max={365} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form="create-quote" disabled={isExecuting}>
            {isExecuting ? (
              <Loader2Icon className="mr-2 size-4 animate-spin" />
            ) : null}
            Create quote
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const OrganizationPicker = (props: {
  organizations: { id: string; name: string }[];
  value: string;
  onChange: (value: string) => void;
}) => {
  const { organizations, value, onChange } = props;
  const [open, setOpen] = useState(false);
  const current = organizations.find(
    (organization) => organization.id === value,
  );

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <FormControl>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "w-full justify-between font-normal",
              !current && "text-muted-foreground",
            )}
          >
            <span className="truncate">
              {current?.name ?? "Select an organization"}
            </span>
            <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </FormControl>
      </PopoverTrigger>
      <PopoverContent
        className="w-(--radix-popover-trigger-width) p-0"
        align="start"
      >
        <Command>
          <CommandInput placeholder="Search organizations" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              {organizations.map((organization) => (
                <CommandItem
                  key={organization.id}
                  value={organization.name}
                  onSelect={() => {
                    onChange(organization.id);
                    setOpen(false);
                  }}
                >
                  <CheckIcon
                    className={cn(
                      "mr-2 size-4",
                      organization.id === value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span className="truncate">{organization.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
