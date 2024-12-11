import { logger } from "./logger";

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
