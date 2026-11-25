import type { Course, Organization, User } from "@prisma/client";
import type Stripe from "stripe";
import { config, environment } from "@/config";
import { retrieveInvoice } from "@/features/billing/stripe";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { sendMail } from "./scaleway";

const channels = {
  b2b: "46c99415.arjancodes.com@emea.teams.ms",
};

export async function sendTeamsMessage(
  subject: string,
  content: string,
  channel: string = channels.b2b,
) {
  if (environment !== "production") {
    return;
  }

  await sendMail({
    to: channel,
    subject,
    html: content,
  });
}

export async function handleAccountCreatedEvent(organization: Organization) {
  const subject = "New account created";
  const content = `Organization ${organization.name} has created an account and is pending approval.`;

  await sendTeamsMessage(subject, content);
}

export async function handleOrderPlacedEvent(
  organizationName: string,
  invoiceFinalizationPolicy: string,
  invoiceId: string,
  quantity: number,
  productName: string,
) {
  const invoice = await retrieveInvoice(invoiceId);

  const shouldAutoFinalize =
    config.featureFlags.automaticallyFinalizeInvoice &&
    invoiceFinalizationPolicy === "AUTOMATIC";

  const isManual = !shouldAutoFinalize;

  const totalAmount = formatCurrencyFromCents(
    invoice.total,
    invoice.currency,
    "nl-NL",
  );

  const invoiceLink = stripeDashboardUrl("invoices", invoice.id);

  const subject = `New order placed for ${organizationName} ${invoiceFinalizationPolicy === "MANUAL" ? "(Approval Needed)" : ""}`;
  let content = `Organization ${organizationName} has placed an order for ${quantity} seats of ${productName} (total: ${totalAmount}).`;

  if (isManual) {
    content += ` <a href="${invoiceLink}">Finalize the invoice here</a>`;
  } else {
    content += ` <a href="${invoiceLink}">View invoice</a>`;
  }

  await sendTeamsMessage(subject, content);
}

export async function notifyQuoteCreated(params: {
  organization: Pick<Organization, "name" | "currency">;
  course: Pick<Course, "name">;
  quantity: number;
  quote: Pick<Stripe.Quote, "id" | "amount_total">;
}) {
  const { organization, course, quantity, quote } = params;

  const totalAmount = formatCurrencyFromCents(
    quote.amount_total,
    organization.currency,
    "nl-NL",
  );
  const quoteLink = stripeDashboardUrl("quotes", quote.id);

  const subject = `Quote created by ${organization.name}`;
  const content = `Organization ${organization.name} has created a quote for ${quantity} seats of ${course.name} (total: ${totalAmount}). <a href="${quoteLink}">View quote</a>`;

  await sendTeamsMessage(subject, content);
}

export async function handleActivateAccountEvent(user: User) {
  const subject = "Account activated";
  const content = `User ${user.email} has activated their account.`;

  await sendTeamsMessage(subject, content);
}
