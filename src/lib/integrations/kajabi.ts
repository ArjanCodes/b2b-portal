import { logger } from "@/lib/helpers/logger";

const DEFAULT_KAJABI_API_BASE = "https://api.kajabi.com/v1";

/**
 * Optional redirect of the client to another origin, used by tests to point it
 * at a fake Kajabi server. When `KAJABI_API_BASE_URL` is unset (production and
 * development) the real API base above is used.
 *
 * Resolved per call, so nothing here depends on module import order. The
 * credentials below are read the same way for the same reason.
 */
const kajabiApiBase = () =>
  process.env.KAJABI_API_BASE_URL || DEFAULT_KAJABI_API_BASE;

const kajabiSiteId = () => process.env.KAJABI_SITE_ID;

let cachedToken: { accessToken: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.accessToken;
  }

  const response = await fetch(`${kajabiApiBase()}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: process.env.KAJABI_CLIENT_ID,
      client_secret: process.env.KAJABI_CLIENT_SECRET,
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
  return fetch(`${kajabiApiBase()}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/vnd.api+json",
      ...options.headers,
    },
  });
}

export interface KajabiProduct {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  url: string | null;
}

export interface KajabiOffer {
  id: string;
  title: string;
  description: string | null;
  currency: string;
  priceInCents: number;
  imageUrl: string | null;
  productIds: string[];
  products: KajabiProduct[];
}

interface JsonApiResource {
  id: string;
  type: string;
  attributes: Record<string, unknown>;
  relationships?: Record<string, { data?: { id: string }[] | { id: string } }>;
}

function toKajabiProduct(resource: JsonApiResource): KajabiProduct {
  return {
    id: resource.id,
    title: resource.attributes.title as string,
    description: (resource.attributes.description as string | null) ?? null,
    thumbnailUrl: (resource.attributes.thumbnail_url as string | null) ?? null,
    url: (resource.attributes.url as string | null) ?? null,
  };
}

export async function getOffer(offerId: string): Promise<KajabiOffer> {
  const response = await kajabiRequest(`/offers/${offerId}?include=products`);

  if (!response.ok) {
    const text = await response.text();
    throw new Error(
      `Kajabi offer fetch failed for ${offerId}: ${response.status} ${text}`,
    );
  }

  const { data, included } = (await response.json()) as {
    data: JsonApiResource;
    included?: JsonApiResource[];
  };
  const attributes = data.attributes;

  const relationshipProducts = data.relationships?.products?.data;
  const productIds = Array.isArray(relationshipProducts)
    ? relationshipProducts.map((resource) => resource.id)
    : [];

  const products: KajabiProduct[] = (included ?? [])
    .filter((resource) => resource.type === "products")
    .map(toKajabiProduct);

  return {
    id: data.id,
    title: attributes.title as string,
    description: (attributes.description as string | null) ?? null,
    currency: attributes.currency as string,
    priceInCents: attributes.price_in_cents as number,
    imageUrl: (attributes.image_url as string | null) ?? null,
    productIds,
    products,
  };
}

export interface KajabiCourse {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  offerIds: string[];
}

function toKajabiCourse(resource: JsonApiResource): KajabiCourse {
  const offers = resource.relationships?.offers?.data;
  return {
    id: resource.id,
    title: resource.attributes.title as string,
    description: (resource.attributes.description as string | null) ?? null,
    thumbnailUrl: (resource.attributes.thumbnail_url as string | null) ?? null,
    offerIds: Array.isArray(offers) ? offers.map((offer) => offer.id) : [],
  };
}

async function listResource<T>(
  resource: string,
  params: Record<string, string>,
  map: (resource: JsonApiResource) => T,
): Promise<T[]> {
  const results: T[] = [];
  let path: string | null = `/${resource}?${new URLSearchParams({
    "filter[site_id]": kajabiSiteId(),
    "page[size]": "100",
    ...params,
  }).toString()}`;

  // Follow JSON:API pagination until there are no more pages.
  while (path) {
    const response = await kajabiRequest(path);

    if (!response.ok) {
      const text = await response.text();
      throw new Error(
        `Kajabi ${resource} list failed: ${response.status} ${text}`,
      );
    }

    const { data, links } = (await response.json()) as {
      data: JsonApiResource[];
      links?: { next?: string | null };
    };
    results.push(...(data ?? []).map(map));

    // `links.next` is an absolute URL; strip the API base to reuse kajabiRequest.
    path = links?.next ? links.next.replace(kajabiApiBase(), "") : null;
  }

  return results;
}

export function listCourses(): Promise<KajabiCourse[]> {
  return listResource("courses", { include: "offers" }, toKajabiCourse);
}

export function listProducts(): Promise<KajabiProduct[]> {
  return listResource("products", {}, toKajabiProduct);
}

export async function findContactByEmail(
  email: string,
): Promise<string | null> {
  const params = new URLSearchParams({
    "filter[site_id]": kajabiSiteId(),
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
          subscribed: true,
        },
        relationships: {
          site: {
            data: { type: "sites", id: kajabiSiteId() },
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

export async function findOrCreateContact(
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
          meta: { send_customer_welcome_email: true },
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
