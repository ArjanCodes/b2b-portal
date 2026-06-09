import { logger } from "@/lib/helpers/logger";
import {
  findContactByEmail,
  findOrCreateContact,
  grantOffer,
  revokeOffer,
} from "@/lib/integrations/kajabi";
import stripe from "@/lib/integrations/stripe";

export async function grantStripeOffer({
  stripeProductId,
  name,
  email,
}: {
  stripeProductId: string;
  name: string;
  email: string;
}): Promise<{ success: boolean }> {
  const stripeProduct = await stripe.products.retrieve(stripeProductId);
  if (!stripeProduct) {
    throw new Error(`Stripe product not found for ${stripeProductId}`);
  }

  const { offer_id } = stripeProduct.metadata;
  if (!offer_id) {
    throw new Error(`Offer ID not found for ${stripeProductId}`);
  }

  const contactId = await findOrCreateContact(name, email);
  return grantOffer(contactId, offer_id);
}

export async function revokeStripeOffer({
  stripeProductId,
  email,
}: {
  stripeProductId: string;
  email: string;
}): Promise<{ success: boolean }> {
  const stripeProduct = await stripe.products.retrieve(stripeProductId);
  if (!stripeProduct) {
    throw new Error(`Stripe product not found for ${stripeProductId}`);
  }

  const { offer_id } = stripeProduct.metadata;
  if (!offer_id) {
    throw new Error(`Offer ID not found for ${stripeProductId}`);
  }

  const contactId = await findContactByEmail(email);
  if (!contactId) {
    logger.error(`Kajabi contact not found for ${email}, cannot revoke offer`);
    return { success: false };
  }

  return revokeOffer(contactId, offer_id);
}
