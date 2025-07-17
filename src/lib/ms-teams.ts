import { environment } from "@/config";
import { Organization, User } from "@prisma/client";
import Stripe from "stripe";
import { sendMail } from "./scaleway-email";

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
  organization: Organization,
  invoice: Stripe.Invoice,
) {
  const subject = "New order placed";
  const content = `Organization ${organization.name} has placed a new order with invoice ${invoice.id}. Visit Stripe to view and finalize the invoice.`;

  await sendTeamsMessage(subject, content);
}

export async function handleActivateAccountEvent(user: User) {
  const subject = "Account activated";
  const content = `User ${user.email} has activated their account.`;

  await sendTeamsMessage(subject, content);
}
