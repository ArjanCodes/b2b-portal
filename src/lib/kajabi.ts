import { logger } from "./logger";

const KAJABI_URL_BASE = "https://checkout.kajabi.com/webhooks/offers";

export enum KajabiProduct {
  TSDM = "The Software Designer Mindset",
  TSAM = "The Software Architect Mindset",
  THIRTY_DDC = "30-Day Design Challenge",
  NLP = "Next-Level Python",
  MINDSET = "The Mindset Program",
}

const PRODUCT_TO_OFFER_ID: { [key: string]: number } = {
  [KajabiProduct.TSDM]: 2148816640,
  [KajabiProduct.TSAM]: 2148816644,
  [KajabiProduct.MINDSET]: 2149592273,
  [KajabiProduct.NLP]: 2149592288,
  [KajabiProduct.THIRTY_DDC]: 2149592313,
};

const OFFER_ID_TO_ACTIVATION_ID: { [key: number]: string } = {
  2148816640: "2kPSwKJ8gSyMtMqj", // The Software Designer Mindset
  2148816644: "idJEgruEVZkSbKqY", // The Software Architect Mindset
  2149592273: "XnD9tyX92LwRvjdJ", // The Mindset Program
  2149592288: "WJ26vGtRoxSfNS9G", // Next-Level Python
  2149592313: "of8U3npkxJavbi2w", // 30-Day Design Challenge
};

export async function grantProduct(
  product: KajabiProduct,
  firstName: string,
  lastName: string,
  email: string,
): Promise<Response> {
  const offerId = PRODUCT_TO_OFFER_ID[product];
  logger.info(`Granting ${product} to ${email}`);
  return grantOffer(offerId, firstName, lastName, email);
}

async function grantOffer(
  offerId: number,
  firstName: string,
  lastName: string,
  email: string,
  externalUserId?: string,
): Promise<Response> {
  const payload: { name: string; email: string; external_user_id: string } = {
    name: `${firstName} ${lastName}`,
    email: email,
    external_user_id: externalUserId || email,
  };

  const url = getActivationLink(offerId);
  logger.info(`Granting offer ${offerId} to ${email}`);
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

// Revoke access to a product
export async function revokeProduct(
  product: KajabiProduct,
  firstName: string,
  lastName: string,
  email: string,
): Promise<Response> {
  const offerId = PRODUCT_TO_OFFER_ID[product];
  logger.info(`Revoking ${product} from ${email}`);
  return revokeOffer(offerId, firstName, lastName, email);
}

// Revoke access to an offer
async function revokeOffer(
  offerId: number,
  firstName: string,
  lastName: string,
  email: string,
  externalUserId?: string,
): Promise<Response> {
  const payload: { name: string; email: string; external_user_id: string } = {
    name: `${firstName} ${lastName}`,
    email: email,
    external_user_id: externalUserId || email,
  };
  const url = getDeactivationLink(offerId);
  logger.info(`Revoking offer ${offerId} from ${email}`);
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

function getActivationLink(offerId: number): string {
  const activationId = OFFER_ID_TO_ACTIVATION_ID[offerId];
  if (!activationId) {
    throw new Error(`Offer ID ${offerId} has no activation ID.`);
  }

  return `${KAJABI_URL_BASE}/${activationId}/${offerId}/activate`;
}

function getDeactivationLink(offerId: number): string {
  const activationId = OFFER_ID_TO_ACTIVATION_ID[offerId];
  if (!activationId) {
    throw new Error(`Offer ID ${offerId} has no activation ID.`);
  }

  return `${KAJABI_URL_BASE}/${activationId}/${offerId}/deactivate`;
}
