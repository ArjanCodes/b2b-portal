import { logger } from "./logger";
import stripe from "./stripe";

const KAJABI_API_BASE = "https://api.kajabi.com/v1";
const KAJABI_CLIENT_ID = process.env.KAJABI_CLIENT_ID!;
const KAJABI_CLIENT_SECRET = process.env.KAJABI_CLIENT_SECRET!;
const KAJABI_SITE_ID = process.env.KAJABI_SITE_ID!;

// --- OAuth Token Management ---

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.accessToken;
  }

  const response = await fetch(`${KAJABI_API_BASE}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: KAJABI_CLIENT_ID,
      client_secret: KAJABI_CLIENT_SECRET,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Kajabi OAuth token request failed: ${response.status} ${text}`,
    );
  }

  const data = await response.json();
  cachedToken = {
    accessToken: data.access_token,
    // Refresh 60s before expiry
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };

  return cachedToken.accessToken;
}

async function kajabiRequest(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const token = await getAccessToken();
  return fetch(`${KAJABI_API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/vnd.api+json",
      ...options.headers,
    },
  });
}

// --- Contact Lookup/Creation ---

async function findContactByEmail(email: string): Promise<string | null> {
  const params = new URLSearchParams({
    "filter[site_id]": KAJABI_SITE_ID,
    "filter[email_contains]": email,
  });

  const response = await kajabiRequest(`/contacts?${params.toString()}`);

  if (!response.ok) {
    const text = await response.text();
    logger.error(`Kajabi contact search failed: ${response.status} ${text}`);
    return null;
  }

  const data = await response.json();
  const contacts = data.data;

  if (!contacts || contacts.length === 0) {
    return null;
  }

  // Find exact email match (filter is "contains" so we need exact match)
  const exactMatch = contacts.find(
    (c: { attributes: { email: string } }) =>
      c.attributes.email.toLowerCase() === email.toLowerCase(),
  );

  return exactMatch?.id ?? null;
}

async function createContact(name: string, email: string): Promise<string> {
  const response = await kajabiRequest("/contacts", {
    method: "POST",
    body: JSON.stringify({
      data: {
        type: "contacts",
        attributes: {
          name,
          email,
        },
        relationships: {
          site: {
            data: { type: "sites", id: KAJABI_SITE_ID },
          },
        },
      },
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Kajabi contact creation failed: ${response.status} ${text}`,
    );
  }

  const data = await response.json();
  return data.data.id;
}

async function findOrCreateContact(
  name: string,
  email: string,
): Promise<string> {
  const existingId = await findContactByEmail(email);
  if (existingId) {
    return existingId;
  }

  logger.info(`Creating Kajabi contact for ${email}`);
  return createContact(name, email);
}

// --- Grant/Revoke Offers ---

export async function grantOffer(
  contactId: string,
  offerId: string,
): Promise<{ success: boolean }> {
  logger.info(`Granting offer ${offerId} to contact ${contactId}`);

  try {
    const response = await kajabiRequest(
      `/contacts/${contactId}/relationships/offers`,
      {
        method: "POST",
        body: JSON.stringify({
          data: [{ type: "offers", id: offerId }],
          meta: { send_customer_welcome_email: false },
        }),
      },
    );

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        `Failed to grant offer ${offerId} to contact ${contactId}: ${response.status} ${text}`,
      );
      return { success: false };
    }

    return { success: true };
  } catch (error) {
    logger.error(
      `Error granting offer ${offerId} to contact ${contactId}: ${error}`,
    );
    return { success: false };
  }
}

export async function revokeOffer(
  contactId: string,
  offerId: string,
): Promise<{ success: boolean }> {
  logger.info(`Revoking offer ${offerId} from contact ${contactId}`);

  try {
    const response = await kajabiRequest(
      `/contacts/${contactId}/relationships/offers`,
      {
        method: "DELETE",
        body: JSON.stringify({
          data: [{ type: "offers", id: offerId }],
        }),
      },
    );

    if (!response.ok) {
      const text = await response.text();
      logger.error(
        `Failed to revoke offer ${offerId} from contact ${contactId}: ${response.status} ${text}`,
      );
      return { success: false };
    }

    return { success: true };
  } catch (error) {
    logger.error(
      `Error revoking offer ${offerId} from contact ${contactId}: ${error}`,
    );
    return { success: false };
  }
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
