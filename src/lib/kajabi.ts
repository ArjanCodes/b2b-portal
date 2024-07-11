const KAJABI_URL_BASE = "https://checkout.kajabi.com/webhooks/offers";

enum Product {
  TSDM = "TSDM",
  TSAM = "TSAM",
  THIRTY_DDC = "THIRTY_DDC",
  NLP = "NLP",
  MINDSET = "MINDSET",
}

const PRODUCT_TO_OFFER_ID: { [key: string]: number } = {
  [Product.TSDM]: 2148816640,
  [Product.TSAM]: 2148816644,
  [Product.MINDSET]: 2149592273,
  [Product.NLP]: 2149592288,
  [Product.THIRTY_DDC]: 2149592313,
};

const OFFER_ID_TO_ACTIVATION_ID: { [key: number]: string } = {
  2148816640: "2kPSwKJ8gSyMtMqj", // The Software Designer Mindset
  2148816644: "idJEgruEVZkSbKqY", // The Software Architect Mindset
  2149592273: "XnD9tyX92LwRvjdJ", // The Mindset Program
  2149592288: "WJ26vGtRoxSfNS9G", // Next-Level Python
  2149592313: "of8U3npkxJavbi2w", // 30-Day Design Challenge
};

async function grantProduct(
  product: Product,
  firstName: string,
  lastName: string,
  email: string,
): Promise<Response> {
  const offerId = PRODUCT_TO_OFFER_ID[product];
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
  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

// Revoke access to a product
async function revokeProduct(
  product: Product,
  firstName: string,
  lastName: string,
  email: string,
): Promise<Response> {
  const offerId = PRODUCT_TO_OFFER_ID[product];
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
