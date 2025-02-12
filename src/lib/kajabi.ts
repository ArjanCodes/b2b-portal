import { config } from "@/config";
import { Course, Learner } from "@prisma/client";
import { subscribeToTag, unsubscribeFromTag } from "./kit";
import { logger } from "./logger";
import stripe from "./stripe";

const KAJABI_URL_BASE = "https://checkout.kajabi.com/webhooks/offers";

type KajabiUser = {
  name: string;
  email: string;
  externalUserId?: string;
};

export async function grantOffer(
  offerId: string,
  activationId: string,
  user: KajabiUser,
): Promise<Response> {
  const { name, email, externalUserId } = user;

  const payload: { name: string; email: string; external_user_id: string } = {
    name: name,
    email: email,
    external_user_id: externalUserId || email,
  };

  const url = `${KAJABI_URL_BASE}/${activationId}/${offerId}/activate`;
  logger.info(`Granting offer ${offerId} to ${email}`);
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function grantStripeOffer(
  course: Course,
  learner: Learner,
): Promise<{
  success: boolean;
} | null> {
  const stripeProduct = await stripe.products.retrieve(course.stripeProductId);
  if (!stripeProduct) {
    throw new Error(`Stripe product not found for ${course.stripeProductId}`);
  }

  const { activation_id, offer_id, kit_tag_id } = stripeProduct.metadata;
  if (!activation_id || !offer_id) {
    throw new Error(
      `Activation or offer not found for ${course.stripeProductId}`,
    );
  }

  if (kit_tag_id) {
    await subscribeToTag(kit_tag_id, learner.email);
    await subscribeToTag(config.kitTags.B2B_LEARNER, learner.email);
  }

  try {
    await grantOffer(offer_id, activation_id, {
      name: learner.name,
      email: learner.email,
    });
    return {
      success: true,
    };
  } catch (error) {
    logger.error(`Error granting offer: ${error}`);
    return null;
  }
}

// Revoke access to an offer
export async function revokeOffer(
  offerId: string,
  activationId: string,
  user: KajabiUser,
): Promise<Response> {
  const { name, email, externalUserId } = user;

  const payload: { name: string; email: string; external_user_id: string } = {
    name: name,
    email: email,
    external_user_id: externalUserId || email,
  };
  const url = `${KAJABI_URL_BASE}/${activationId}/${offerId}/deactivate`;
  logger.info(`Revoking offer ${offerId} from ${email}`);
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function revokeStripeOffer(
  course: Course,
  learner: Learner,
): Promise<{
  success: boolean;
} | null> {
  const stripeProduct = await stripe.products.retrieve(course.stripeProductId);
  if (!stripeProduct) {
    throw new Error(`Stripe product not found for ${course.stripeProductId}`);
  }

  const { activation_id, offer_id, kit_tag_id } = stripeProduct.metadata;
  if (!activation_id || !offer_id) {
    throw new Error(
      `Activation or offer not found for ${course.stripeProductId}`,
    );
  }

  if (kit_tag_id) {
    await unsubscribeFromTag(kit_tag_id, learner.email);
  }

  try {
    await revokeOffer(offer_id, activation_id, {
      name: learner.name,
      email: learner.email,
    });
    return {
      success: true,
    };
  } catch (error) {
    logger.error(`Error revoking offer: ${error}`);
    return null;
  }
}
