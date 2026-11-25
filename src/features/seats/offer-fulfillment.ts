import { retrieveProduct } from "@/features/courses/stripe";
import { bestEffort } from "@/lib/helpers/best-effort";
import { logger } from "@/lib/helpers/logger";
import {
  findContactByEmail,
  findOrCreateContact,
  grantOffer,
  revokeOffer,
} from "@/lib/integrations/kajabi";

/**
 * Resolves the Kajabi `offer_id` stored on a Stripe product's metadata.
 * Throws if the product or its offer mapping is missing.
 */
async function resolveOfferId(stripeProductId: string): Promise<string> {
  const stripeProduct = await retrieveProduct(stripeProductId);
  if (!stripeProduct) {
    throw new Error(`Stripe product not found for ${stripeProductId}`);
  }

  const { offer_id } = stripeProduct.metadata;
  if (!offer_id) {
    throw new Error(`Offer ID not found for ${stripeProductId}`);
  }

  return offer_id;
}

export async function grantStripeOffer({
  stripeProductId,
  name,
  email,
}: {
  stripeProductId: string;
  name: string;
  email: string;
}): Promise<{ success: boolean }> {
  const offerId = await resolveOfferId(stripeProductId);

  const contactId = await findOrCreateContact(name, email);
  return grantOffer(contactId, offerId);
}

export async function revokeStripeOffer({
  stripeProductId,
  email,
}: {
  stripeProductId: string;
  email: string;
}): Promise<void> {
  const offerId = await resolveOfferId(stripeProductId);

  const contactId = await findContactByEmail(email);
  if (!contactId) {
    logger.info(`Kajabi contact not found for ${email}, nothing to revoke`);
    return;
  }

  await bestEffort(`revoke Kajabi offer ${offerId}`, () =>
    revokeOffer(contactId, offerId),
  );
}
