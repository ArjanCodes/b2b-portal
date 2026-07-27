import type { Organization, User } from "@prisma/client";
import { config, environment } from "@/config";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import stripe from "@/lib/integrations/stripe";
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
  const invoice = await stripe.invoices.retrieve(invoiceId);

  const shouldAutoFinalize =
    config.featureFlags.automaticallyFinalizeInvoice &&
    invoiceFinalizationPolicy === "AUTOMATIC";

  const isManual = !shouldAutoFinalize;

  const totalAmount = formatCurrencyFromCents(
    invoice.total,
    invoice.currency,
    "nl-NL",
  );

  const invoiceLink = `https://dashboard.stripe.com/${process.env.NEXT_PUBLIC_STRIPE_ACCOUNT_ID}/invoices/${invoice.id}`;

  const subject = `New order placed for ${organizationName} ${invoiceFinalizationPolicy === "MANUAL" ? "(Approval Needed)" : ""}`;
  let content = `Organization ${organizationName} has placed an order for ${quantity} seats of ${productName} (total: ${totalAmount}).`;

  if (isManual) {
    content += ` <a href="${invoiceLink}">Finalize the invoice here</a>`;
  } else {
    content += ` <a href="${invoiceLink}">View invoice</a>`;
  }

  await sendTeamsMessage(subject, content);
}

export async function notifyQuoteRequested(params: {
  organizationName: string;
  courseName: string;
  quantity: number;
  quoteId: string;
}) {
  const { organizationName, courseName, quantity, quoteId } = params;

  const quoteLink = `https://dashboard.stripe.com/${process.env.NEXT_PUBLIC_STRIPE_ACCOUNT_ID}/quotes/${quoteId}`;

  const subject = `Quote requested by ${organizationName}`;
  const content = `Organization ${organizationName} has requested a quote for ${quantity} seats of ${courseName}. <a href="${quoteLink}">Review the draft quote here</a>`;

  await sendTeamsMessage(subject, content);
}

export async function handleActivateAccountEvent(user: User) {
  const subject = "Account activated";
  const content = `User ${user.email} has activated their account.`;

  await sendTeamsMessage(subject, content);
}
