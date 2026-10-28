import {
  Currency,
  type Organization,
  type Prisma,
  type User,
} from "@prisma/client";
import { render } from "react-email";
import type Stripe from "stripe";
import { config } from "@/config";
import AccountActivatedMail from "@/emails/account-activated";
import { createUser, getUsersByOrganization } from "@/features/auth/db";
import {
  createCustomer,
  deleteCustomer,
  listCurrencyLocks,
  updateTaxIdForCustomer,
} from "@/features/billing/stripe";
import { randomToken } from "@/lib/auth/crypto";
import { DomainError } from "@/lib/errors";
import { logger } from "@/lib/helpers/logger";
import { sendMail } from "@/lib/integrations/scaleway";
import stripe from "@/lib/integrations/stripe";
import { createOrganization, deleteOrganization } from "./db";
import { CURRENCY_ORDER } from "./labels";

export async function getAndValidateAdminUser(organizationId: string) {
  const users = await getUsersByOrganization(organizationId);

  const adminUser = users.find((user) => user.role === "ADMIN");

  if (!adminUser) {
    throw new DomainError("Organization must have an admin user");
  }

  return adminUser;
}

export function currencyForCountry(
  country: string | null | undefined,
): Currency {
  return country?.trim().toUpperCase() === "US" ? Currency.usd : Currency.eur;
}

export function otherCurrency(currency: Currency): Currency {
  return CURRENCY_ORDER.find((option) => option !== currency) ?? currency;
}

export type CurrencyLock = {
  kind: "quote" | "invoiceItem" | "invoice";
  id: string;
};

export function currencyLock(input: {
  quotes: Stripe.Quote[];
  invoices: Stripe.Invoice[];
  invoiceItems: Stripe.InvoiceItem[];
  from: Currency;
  to: Currency;
}): CurrencyLock | null {
  const { quotes, invoices, invoiceItems } = input;

  if (input.from === input.to) {
    return null;
  }

  const quote = quotes.find(
    ({ status }) => status === "draft" || status === "open",
  );

  if (quote) {
    return { kind: "quote", id: quote.id };
  }

  const invoiceItem = invoiceItems.find((item) => item.invoice === null);

  if (invoiceItem) {
    return { kind: "invoiceItem", id: invoiceItem.id };
  }

  const invoice = invoices.find(({ status }) => status === "open");

  if (invoice?.id) {
    return { kind: "invoice", id: invoice.id };
  }

  return null;
}

export function currencyLockMessage(
  lock: CurrencyLock,
  from: Currency,
  to: Currency,
): string {
  const fromLabel = from.toUpperCase();
  const toLabel = to.toUpperCase();

  switch (lock.kind) {
    case "quote":
      return `A quote in ${fromLabel} is still open. Cancel it before switching to ${toLabel}.`;
    case "invoiceItem":
      return `A pending invoice item in ${fromLabel} blocks the switch. Remove it before switching to ${toLabel}.`;
    case "invoice":
      return `An invoice in ${fromLabel} is still open. Pay or cancel it before switching to ${toLabel}.`;
  }
}

export async function findCurrencyLock(
  stripeCustomerId: string,
  from: Currency,
  to: Currency,
): Promise<CurrencyLock | null> {
  if (from === to) {
    return null;
  }

  const locks = await listCurrencyLocks(stripeCustomerId);

  return currencyLock({ ...locks, from, to });
}

export async function findCurrencySwitchBlocker(
  stripeCustomerId: string,
  from: Currency,
  to: Currency,
): Promise<string | null> {
  const lock = await findCurrencyLock(stripeCustomerId, from, to);

  return lock ? currencyLockMessage(lock, from, to) : null;
}

export function toOrganizationDirectoryRow(
  organization: Pick<
    Organization,
    "id" | "name" | "status" | "currency" | "createdAt"
  > & {
    users: Pick<User, "email" | "role" | "lastActive">[];
    _count: { seats: number };
  },
) {
  const admin = organization.users.find((user) => user.role === "ADMIN");

  return {
    id: organization.id,
    name: organization.name,
    status: organization.status,
    currency: organization.currency,
    createdAt: organization.createdAt,
    adminEmail: admin?.email ?? "N/A",
    lastActive: admin?.lastActive ?? null,
    usersCount: organization.users.length,
    seatsCount: organization._count.seats,
  };
}

function firstNameOf(name: string): string {
  const trimmed = name.trim();
  return trimmed.split(/\s+/)[0] || trimmed;
}

export async function sendActivationEmail(adminUser: {
  id: string;
  name: string;
  email: string;
}) {
  logger.info(`Sending account approval email to user: ${adminUser.id}`);

  const emailHtml = await render(
    AccountActivatedMail({
      firstName: firstNameOf(adminUser.name),
      orderUrl: `${config.url}/dashboard/courses`,
    }),
  );

  await sendMail({
    to: adminUser.email,
    subject: "Your ArjanCodes Business Portal account is now active",
    html: emailHtml,
    cc: [config.email.main],
    replyTo: config.email.support,
  });
}

/**
 * Extra Stripe update params a caller may thread through, such as immediate
 * tax-location validation or expanding tax ids on the returned customer.
 */
type StripeCustomerUpdateExtras = Pick<
  Stripe.CustomerUpdateParams,
  "tax" | "expand"
>;

export async function updateStripeCustomerInfo(
  stripeCustomerId: string,
  {
    name,
    billingAddress,
    billingEmail,
  }: {
    name: string;
    billingAddress: {
      line1: string;
      line2?: string | null;
      city: string;
      state?: string | null;
      postalCode: string;
      country: string;
    };
    billingEmail?: string;
  },
  extras: StripeCustomerUpdateExtras = {},
) {
  return await stripe.customers.update(stripeCustomerId, {
    name,
    email: billingEmail || undefined,
    address: {
      line1: billingAddress.line1,
      // `??`, not `||`: an empty string is a value the caller chose and must
      // reach Stripe (it clears the field there); only null/undefined means
      // "nothing to send".
      line2: billingAddress.line2 ?? undefined,
      city: billingAddress.city,
      state: billingAddress.state ?? undefined,
      postal_code: billingAddress.postalCode,
      country: billingAddress.country,
    },
    ...extras,
  });
}

export async function updateStripeCustomer(
  organization: {
    stripeCustomerId: string;
    taxId: string | null | undefined;
  },
  input: {
    name: string;
    billingAddress: {
      line1: string;
      line2?: string | null;
      city: string;
      state?: string | null;
      postalCode: string;
      country: string;
    };
    taxId: string | null | undefined;
    billingEmail?: string;
  },
  extras: StripeCustomerUpdateExtras = {},
) {
  const { stripeCustomerId, taxId } = organization;
  const { name, billingAddress, taxId: newTaxId, billingEmail } = input;
  const stripeCustomer = await updateStripeCustomerInfo(
    stripeCustomerId,
    {
      name,
      billingAddress,
      billingEmail,
    },
    extras,
  );

  // Only touch the tax id when it actually changed.
  if (newTaxId && newTaxId !== taxId) {
    const country = stripeCustomer.address?.country;

    if (!country) {
      throw new DomainError(
        "The Stripe customer has no billing country; set the billing address country before updating the tax ID.",
      );
    }

    const { success, message } = await updateTaxIdForCustomer(
      stripeCustomerId,
      newTaxId,
      country,
    );

    if (!success) {
      logger.error(
        `Failed to update tax id for customer ${stripeCustomerId}: ${message}`,
      );
      throw new DomainError(message);
    }
  }

  return stripeCustomer;
}

/**
 * Either reuse an existing Stripe customer, or create a new one. Only a customer
 * this call creates is eligible for rollback — an existing one is never deleted.
 */
type StripeCustomerInput =
  | { create: Stripe.CustomerCreateParams }
  | { existingId: string };

/**
 * Provision a new organization together with its first admin user.
 *
 * This is the single home for the Stripe-customer → organization → admin-user
 * saga that both signup (self-serve) and the sys-admin "create organization"
 * flow perform. Because the steps span Stripe and the database — which cannot
 * share a transaction — failures are unwound with compensating cleanup, run in
 * reverse order of the work done so far:
 *
 *   - a Stripe customer is rolled back only when *this* call created it (an
 *     existing, caller-supplied customer is left alone);
 *   - the organization row is dropped if the admin user cannot be created, so we
 *     never strand an org with no admin.
 *
 * The caller owns everything *after* provisioning (emails, sessions, events).
 */
export async function provisionOrganization(input: {
  stripeCustomer: StripeCustomerInput;
  /** When set, the customer's tax id is registered after creation. */
  taxId?: { value: string; country: string } | null;
  organization: Omit<
    Prisma.OrganizationCreateInput,
    "appId" | "stripeCustomerId" | "billingAddress"
  > & { billingAddress: Prisma.BillingAddressCreateInput };
  adminUser: Omit<Prisma.UserUncheckedCreateInput, "organizationId">;
}) {
  // Compensating cleanups, applied in reverse on any failure. Each step pushes
  // its undo only after it succeeds, so we never roll back work we didn't do.
  const rollbacks: Array<() => Promise<unknown>> = [];
  const unwind = async () => {
    for (const rollback of rollbacks.reverse()) {
      await rollback().catch((cleanupError) => {
        logger.error(`Provisioning rollback step failed: ${cleanupError}`);
      });
    }
  };

  try {
    let stripeCustomerId: string;

    if ("existingId" in input.stripeCustomer) {
      stripeCustomerId = input.stripeCustomer.existingId;
    } else {
      logger.info(
        `Creating stripe customer for ${input.stripeCustomer.create.email}`,
      );
      const customer = await createCustomer(input.stripeCustomer.create);

      if (!customer) {
        throw new DomainError("Failed to sign up. Please try again later.");
      }

      stripeCustomerId = customer.id;
      rollbacks.push(() => deleteCustomer(stripeCustomerId));
    }

    if (input.taxId) {
      const { success, message } = await updateTaxIdForCustomer(
        stripeCustomerId,
        input.taxId.value,
        input.taxId.country,
      );

      if (!success) {
        throw new DomainError(message);
      }
    }

    logger.info(`Creating organization ${input.organization.name}`);
    const organization = await createOrganization({
      ...input.organization,
      currency:
        input.organization.currency ??
        currencyForCountry(input.organization.billingAddress.country),
      appId: randomToken(),
      stripeCustomerId,
    });
    logger.info(`Created organization ${organization.id}`);
    rollbacks.push(() => deleteOrganization(organization.id));

    logger.info(`Creating admin user for organization ${organization.id}`);
    const user = await createUser({
      ...input.adminUser,
      organizationId: organization.id,
    });
    logger.info(`Created admin user ${user.id}`);

    return { stripeCustomerId, organization, user };
  } catch (error) {
    logger.error("Provisioning failed; rolling back");
    await unwind();
    throw error;
  }
}
