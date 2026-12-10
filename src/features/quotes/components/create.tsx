"use client";

import type { Course, Currency } from "@prisma/client";
import { CaretSortIcon } from "@radix-ui/react-icons";
import { CheckIcon, Loader2Icon, LockIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { type ComponentProps, useEffect, useState, useTransition } from "react";
import { useWatch } from "react-hook-form";
import { toast } from "sonner";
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
import type { DiscountType } from "@/features/billing/discount";
import { priceInCurrency, productIdPricedIn } from "@/features/courses/core";
import { getTaxLabel } from "@/features/orders/components/price-breakdown";
import { type TaxCustomer, taxCustomerOf } from "@/features/orders/core";
import { buildOrderPricing } from "@/features/orders/pricing";
import {
  adminCurrencySwitchBlockerAction,
  adminSetOrganizationCurrencyAction,
} from "@/features/organizations/actions/admin";
import { CurrencyToggle } from "@/features/organizations/components/currency-toggle";
import {
  CURRENCY_LABELS,
  CURRENCY_ORDER,
} from "@/features/organizations/labels";
import { createQuoteAction } from "@/features/quotes/actions";
import { createQuoteSchema } from "@/features/quotes/schema";
import { useActionForm } from "@/hooks/use-action-form";
import { serverErrorMessage } from "@/lib/helpers/server-error";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { cn } from "@/lib/utils";

type OrganizationOption = {
  id: string;
  name: string;
  currency: Currency;
  discountPercentage: number | null;
  billingAddress: { country: string };
  taxId: string | null;
};

type Props = {
  courses: Course[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
} & (
  | {
      organizationId: string;
      currency: Currency;
      discountPercentage: number | null;
      taxCustomer: TaxCustomer;
      organizations?: never;
    }
  | {
      organizationId?: string;
      currency?: never;
      discountPercentage?: never;
      taxCustomer?: never;
      organizations: OrganizationOption[];
    }
);

type LockKind = "quote" | "invoiceItem" | "invoice";

const LOCK_COPY = {
  quote: { reason: "an open quote", link: "View quote" },
  invoiceItem: { reason: "a pending invoice item", link: "View in Stripe" },
  invoice: { reason: "an open invoice", link: "View invoice" },
} as const satisfies Record<LockKind, { reason: string; link: string }>;

const DISCOUNT_COPY = {
  none: null,
  volume: "volume tier",
  organization: "organization discount",
  promo: "one-time discount",
} as const satisfies Record<DiscountType, string | null>;

const pricedCoursesIn = (courses: Course[], currency: Currency | undefined) =>
  currency
    ? courses.flatMap((course) => {
        const price = priceInCurrency(course, currency);
        return price ? [{ course, price }] : [];
      })
    : [];

const wholeNumber = (value: unknown, min: number, max: number) => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min;
};

export const CreateQuote = (props: Props) => {
  const { organizationId, organizations, courses, open, onOpenChange } = props;

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined;
  const isOpen = open ?? internalOpen;
  const setIsOpen = onOpenChange ?? setInternalOpen;
  const router = useRouter();

  const organizationOf = (id: string | undefined) =>
    organizations?.find((organization) => organization.id === id);
  const currencyOf = (id: string | undefined) =>
    props.currency ?? organizationOf(id)?.currency;

  const { form, onSubmit, isExecuting } = useActionForm(
    createQuoteSchema,
    createQuoteAction,
    {
      mode: "onChange",
      defaultValues: {
        organizationId: organizationId ?? "",
        stripeProductId: productIdPricedIn(
          courses,
          currencyOf(organizationId),
          "",
        ),
        quantity: 1,
        reference: "",
        promoCode: "",
        expiresInDays: 30,
        discountPct: 0,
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

  const selectedOrganizationId = useWatch({
    control: form.control,
    name: "organizationId",
  });
  const [requestedCurrency, setRequestedCurrency] = useState<Currency | null>(
    null,
  );
  const [lockState, setLockState] = useState<{
    organizationId: string;
    lock: { kind: LockKind; url: string } | null;
  } | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const { execute: checkLock, isExecuting: isCheckingLock } = useAction(
    adminCurrencySwitchBlockerAction,
    {
      onSuccess: ({ data, input }) => {
        setLockState({ organizationId: input.organizationId, lock: data.lock });
      },
      onError: ({ input }) => {
        setLockState({ organizationId: input.organizationId, lock: null });
      },
    },
  );

  const { execute: switchCurrency, isExecuting: isSwitchingCurrency } =
    useAction(adminSetOrganizationCurrencyAction, {
      onSuccess: () => {
        startRefresh(() => {
          router.refresh();
          setRequestedCurrency(null);
        });
      },
      onError: ({ error, input }) => {
        setRequestedCurrency(null);
        toast.error(
          serverErrorMessage(
            error.serverError,
            "Could not switch the currency. Please try again.",
          ),
        );
        checkLock({ organizationId: input.organizationId });
      },
    });

  useEffect(() => {
    if (isOpen && selectedOrganizationId) {
      checkLock({ organizationId: selectedOrganizationId });
    }
  }, [isOpen, selectedOrganizationId, checkLock]);

  const currency = requestedCurrency ?? currencyOf(selectedOrganizationId);
  const isCurrencyPending = isSwitchingCurrency || isRefreshing;
  const isLockPending =
    !!selectedOrganizationId &&
    (isCheckingLock || lockState?.organizationId !== selectedOrganizationId);
  const currencyLock =
    lockState?.organizationId === selectedOrganizationId
      ? lockState.lock
      : null;

  const selectCurrency = (next: Currency) => {
    if (!selectedOrganizationId) return;

    setRequestedCurrency(next);
    switchCurrency({ organizationId: selectedOrganizationId, currency: next });
  };

  const pricedCourses = pricedCoursesIn(courses, currency);
  const selectedProductId = useWatch({
    control: form.control,
    name: "stripeProductId",
  });
  const selected = pricedCourses.find(
    ({ course }) => course.stripeProductId === selectedProductId,
  );
  const pricedProductId = productIdPricedIn(
    courses,
    currency,
    selectedProductId,
  );

  useEffect(() => {
    if (pricedProductId !== selectedProductId) {
      form.setValue("stripeProductId", pricedProductId);
    }
  }, [pricedProductId, selectedProductId, form]);

  const coursePlaceholder = !currency
    ? "Select an organization first"
    : pricedCourses.length === 0
      ? `No courses priced in ${CURRENCY_LABELS[currency]}`
      : "Select a course";

  const rawQuantity = useWatch({ control: form.control, name: "quantity" });
  const rawDiscountPct = useWatch({
    control: form.control,
    name: "discountPct",
  });
  const quantity = wholeNumber(rawQuantity, 0, 100);
  const discountPct = wholeNumber(rawDiscountPct, 0, 100);
  const orgDiscountPct =
    props.discountPercentage ??
    organizationOf(selectedOrganizationId)?.discountPercentage ??
    0;
  const selectedOrganization = organizationOf(selectedOrganizationId);
  const taxCustomer =
    props.taxCustomer ??
    (selectedOrganization ? taxCustomerOf(selectedOrganization) : null);
  const pricing =
    selected && taxCustomer
      ? buildOrderPricing({
          unitPriceCents: selected.price.amount,
          quantity,
          country: taxCustomer.country,
          vatIds: taxCustomer.vatIds,
          orgDiscountPct,
          promoDiscountPct: discountPct,
        })
      : null;
  const discountLabel = pricing ? DISCOUNT_COPY[pricing.discount.type] : null;

  const selectOrganization = (id: string) => {
    form.setValue("organizationId", id, { shouldValidate: true });
    form.setValue(
      "stripeProductId",
      productIdPricedIn(
        courses,
        currencyOf(id),
        form.getValues("stripeProductId"),
      ),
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
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Create a quote</DialogTitle>
          <DialogDescription>
            Select a course and the number of seats. Accepting the quote
            generates an invoice.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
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
                      disabled={isCurrencyPending}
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
                  <div className="flex items-center justify-between gap-2">
                    <FormLabel>Course</FormLabel>
                    {currency ? (
                      <div className="flex items-center gap-1.5">
                        {currencyLock ? (
                          <LockIcon className="size-3.5 text-muted-foreground" />
                        ) : null}
                        <CurrencyToggle
                          value={currency}
                          options={CURRENCY_ORDER}
                          onValueChange={selectCurrency}
                          disabled={
                            !selectedOrganizationId ||
                            isLockPending ||
                            !!currencyLock
                          }
                          pending={isCurrencyPending}
                          aria-label="Billing currency"
                          title="Billing currency of the organization"
                        />
                      </div>
                    ) : null}
                  </div>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={pricedCourses.length === 0}
                  >
                    <FormControl>
                      <SelectTrigger className="gap-2">
                        <SelectValue
                          placeholder={coursePlaceholder}
                          className="flex-1 text-left"
                        >
                          {selected?.course.name}
                        </SelectValue>
                        {currency && selected ? (
                          <span className="ml-auto shrink-0 text-muted-foreground">
                            {formatCurrencyFromCents(
                              selected.price.amount,
                              currency,
                            )}
                          </span>
                        ) : null}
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
                  {currency && currencyLock ? (
                    <p className="text-[0.8rem] text-muted-foreground">
                      Locked to {CURRENCY_LABELS[currency]} by{" "}
                      {LOCK_COPY[currencyLock.kind].reason}.{" "}
                      <a
                        href={currencyLock.url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-primary hover:underline"
                      >
                        {LOCK_COPY[currencyLock.kind].link}
                      </a>
                    </p>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="quantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Seats</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={100} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expiresInDays"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expires in</FormLabel>
                    <FormControl>
                      <SuffixedInput
                        suffix="days"
                        type="number"
                        min={1}
                        max={365}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="discountPct"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Discount{" "}
                      <span className="font-normal text-muted-foreground">
                        (optional)
                      </span>
                    </FormLabel>
                    <FormControl>
                      <SuffixedInput
                        suffix="%"
                        type="number"
                        min={0}
                        max={100}
                        placeholder="0"
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="reference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Reference{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </FormLabel>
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
            {currency && selected && pricing ? (
              <div className="flex items-baseline justify-between gap-4 border-t pt-4 text-sm">
                <p className="text-muted-foreground">
                  {quantity} ×{" "}
                  {formatCurrencyFromCents(selected.price.amount, currency)}
                  {discountLabel
                    ? ` · ${pricing.discount.pct}% ${discountLabel}`
                    : null}
                </p>
                <div className="text-right">
                  <p className="font-semibold">
                    Total {formatCurrencyFromCents(pricing.total, currency)}
                  </p>
                  <p className="text-muted-foreground">
                    {getTaxLabel(pricing.tax)}{" "}
                    {formatCurrencyFromCents(pricing.tax.amount, currency)}
                  </p>
                </div>
              </div>
            ) : null}
          </form>
        </Form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-quote"
            disabled={isExecuting || isCurrencyPending || isLockPending}
          >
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

const SuffixedInput = ({
  suffix,
  className,
  ...props
}: ComponentProps<typeof Input> & { suffix: string }) => (
  <div
    className={cn(
      "flex h-9 items-center rounded-md border border-input shadow-xs transition-colors focus-within:ring-1 focus-within:ring-ring",
      className,
    )}
  >
    <Input
      className="h-full min-w-0 border-0 shadow-none focus-visible:ring-0"
      {...props}
    />
    <span className="flex h-full items-center border-l px-3 text-sm text-muted-foreground">
      {suffix}
    </span>
  </div>
);
const OrganizationPicker = (props: {
  organizations: { id: string; name: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) => {
  const { organizations, value, onChange, disabled } = props;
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
            disabled={disabled}
            className={cn(
              "w-full justify-between px-3 font-normal",
              !current && "text-muted-foreground",
            )}
          >
            <span className="truncate">
              {current?.name ?? "Select an organization"}
            </span>
            <CaretSortIcon className="size-4 shrink-0 opacity-50" />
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
