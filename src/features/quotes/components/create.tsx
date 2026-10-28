"use client";

import type { Course, Currency } from "@prisma/client";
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
import { priceInCurrency } from "@/features/courses/core";
import { createQuoteAction } from "@/features/quotes/actions";
import { createQuoteSchema } from "@/features/quotes/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";

type OrganizationOption = { id: string; name: string; currency: Currency };

type Props = {
  courses: Course[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} & (
  | { organizationId: string; currency: Currency; organizations?: never }
  | {
      organizationId?: string;
      currency?: never;
      organizations: OrganizationOption[];
    }
);

const pricedCoursesIn = (courses: Course[], currency: Currency | undefined) =>
  currency
    ? courses.flatMap((course) => {
        const price = priceInCurrency(course, currency);
        return price ? [{ course, price }] : [];
      })
    : [];

export const CreateQuote = (props: Props) => {
  const { organizationId, organizations, courses, open, onOpenChange } = props;

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = open ?? internalOpen;
  const setIsOpen = onOpenChange ?? setInternalOpen;
  const router = useRouter();

  const currencyOf = (id: string | undefined) =>
    props.currency ??
    organizations?.find((organization) => organization.id === id)?.currency;

  const { form, onSubmit, isExecuting } = useActionForm(
    createQuoteSchema,
    createQuoteAction,
    {
      mode: "onChange",
      defaultValues: {
        organizationId: organizationId ?? "",
        stripeProductId:
          pricedCoursesIn(courses, currencyOf(organizationId))[0]?.course
            .stripeProductId ?? "",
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

  const currency = currencyOf(form.watch("organizationId"));
  const pricedCourses = pricedCoursesIn(courses, currency);
  const selectedPrice = pricedCourses.find(
    ({ course }) => course.stripeProductId === form.watch("stripeProductId"),
  )?.price;
  const coursePlaceholder = !currency
    ? "Select an organization first"
    : pricedCourses.length === 0
      ? `No courses priced in ${currency.toUpperCase()}`
      : "Select a course";

  const selectOrganization = (id: string) => {
    form.setValue("organizationId", id, { shouldValidate: true });
    form.setValue(
      "stripeProductId",
      pricedCoursesIn(courses, currencyOf(id))[0]?.course.stripeProductId ?? "",
    );
  };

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
          <form
            onSubmit={onSubmit}
            className="min-w-0 space-y-4"
            id="create-quote"
          >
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
                      onChange={selectOrganization}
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
                    value={field.value}
                    disabled={pricedCourses.length === 0}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={coursePlaceholder} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {currency
                        ? pricedCourses.map(({ course, price }) => (
                            <SelectItem
                              key={course.id}
                              value={course.stripeProductId}
                            >
                              {course.name}
                              <span className="text-muted-foreground">
                                {" · "}
                                {formatCurrencyFromCents(
                                  price.amount,
                                  currency,
                                )}
                              </span>
                            </SelectItem>
                          ))
                        : null}
                    </SelectContent>
                  </Select>
                  {currency && selectedPrice ? (
                    <p className="text-sm text-muted-foreground">
                      Unit price{" "}
                      {formatCurrencyFromCents(selectedPrice.amount, currency)}
                      <span className="ml-1 text-xs tracking-wide">
                        {currency.toUpperCase()}
                      </span>
                    </p>
                  ) : null}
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
