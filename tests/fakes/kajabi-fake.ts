import { asString } from "./encoding";
import type { FakeReply, FakeRequest, Route } from "./router";

/**
 * Stateful emulation of the Kajabi JSON:API surface the app talks to: OAuth
 * token issuance, course/product/offer listing, contact lookup and creation,
 * and granting or revoking an offer for a contact.
 *
 * Everything lives under a `/kajabi/v1` prefix so one server can host both this
 * and the Stripe surface. That prefix is exactly what `KAJABI_API_BASE_URL`
 * should be pointed at.
 */

export const KAJABI_PREFIX = "/kajabi/v1";

interface ProductRecord {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  url: string | null;
}

interface OfferRecord {
  id: string;
  title: string;
  description: string | null;
  currency: string;
  priceInCents: number;
  imageUrl: string | null;
  productIds: string[];
}

interface CourseRecord {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  offerIds: string[];
}

interface ContactRecord {
  id: string;
  name: string;
  email: string;
  offerIds: string[];
}

interface KajabiState {
  products: Map<string, ProductRecord>;
  offers: Map<string, OfferRecord>;
  courses: Map<string, CourseRecord>;
  contacts: Map<string, ContactRecord>;
  tokensIssued: number;
  counters: Map<string, number>;
}

function createState(): KajabiState {
  return {
    products: new Map(),
    offers: new Map(),
    courses: new Map(),
    contacts: new Map(),
    tokensIssued: 0,
    counters: new Map(),
  };
}

export interface KajabiProductSeed {
  id?: string;
  title?: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  url?: string | null;
}

export interface KajabiOfferSeed {
  id?: string;
  title?: string;
  description?: string | null;
  currency?: string;
  priceInCents?: number;
  imageUrl?: string | null;
  productIds?: string[];
}

export interface KajabiCourseSeed {
  id?: string;
  title?: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  offerIds?: string[];
}

export interface KajabiContactSeed {
  id?: string;
  name?: string;
  email: string;
  offerIds?: string[];
}

function jsonApiError(status: number, title: string): FakeReply {
  return {
    status,
    body: { errors: [{ status: String(status), title }] },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads the `[{ type: "offers", id }]` payload of a relationship write. */
function relationshipIds(json: unknown): string[] {
  if (!isRecord(json) || !Array.isArray(json.data)) {
    return [];
  }

  return json.data.flatMap((entry) =>
    isRecord(entry) && typeof entry.id === "string" ? [entry.id] : [],
  );
}

/** `expires_in` of an issued token, in seconds. Matches the real API. */
const DEFAULT_TOKEN_EXPIRES_IN = 7200;

export class KajabiFake {
  private state = createState();
  private tokenExpiresIn = DEFAULT_TOKEN_EXPIRES_IN;

  readonly routes: Route[] = [
    {
      method: "POST",
      pattern: `${KAJABI_PREFIX}/oauth/token`,
      handler: () => this.issueToken(),
    },
    {
      method: "GET",
      pattern: `${KAJABI_PREFIX}/offers/:id`,
      handler: (request) => this.retrieveOffer(request),
    },
    {
      method: "GET",
      pattern: `${KAJABI_PREFIX}/courses`,
      handler: () => this.listCourses(),
    },
    {
      method: "GET",
      pattern: `${KAJABI_PREFIX}/products`,
      handler: () => this.listProducts(),
    },
    {
      method: "GET",
      pattern: `${KAJABI_PREFIX}/contacts`,
      handler: (request) => this.searchContacts(request),
    },
    {
      method: "POST",
      pattern: `${KAJABI_PREFIX}/contacts`,
      handler: (request) => this.createContact(request),
    },
    {
      method: "POST",
      pattern: `${KAJABI_PREFIX}/contacts/:id/relationships/offers`,
      handler: (request) => this.grantOffers(request),
    },
    {
      method: "DELETE",
      pattern: `${KAJABI_PREFIX}/contacts/:id/relationships/offers`,
      handler: (request) => this.revokeOffers(request),
    },
  ];

  reset(): void {
    this.state = createState();
    this.tokenExpiresIn = DEFAULT_TOKEN_EXPIRES_IN;
  }

  /**
   * Sets the `expires_in` the token endpoint reports, in seconds.
   *
   * The app caches its OAuth token in module scope for the lifetime of its
   * process, and that process outlives every spec in a run: once it holds a
   * two-hour token, arming a failure on the token endpoint injects nothing. A
   * value of `60` is already expired by the client's own 60s refresh margin, so
   * every Kajabi call fetches a new token and the endpoint stays testable.
   *
   * Reset along with the rest of the fake, so a spec that wants it sets it
   * before its first Kajabi call.
   */
  setTokenExpiresIn(seconds: number): void {
    this.tokenExpiresIn = seconds;
  }

  /**
   * Every route except the token endpoint requires a bearer token, so a broken
   * OAuth flow surfaces as a 401 rather than as mysteriously empty data.
   */
  authenticate(request: FakeRequest): FakeReply | null {
    if (request.path === `${KAJABI_PREFIX}/oauth/token`) {
      return null;
    }

    const header = request.headers.authorization;
    if (typeof header === "string" && /^Bearer\s+\S/.test(header)) {
      return null;
    }

    return jsonApiError(401, "Unauthorized");
  }

  private nextId(prefix: string): string {
    const next = (this.state.counters.get(prefix) ?? 0) + 1;
    this.state.counters.set(prefix, next);
    return `${prefix}_${next}`;
  }

  seedProduct(seed: KajabiProductSeed = {}): string {
    const id = seed.id ?? this.nextId("kjp");
    this.state.products.set(id, {
      id,
      title: seed.title ?? `Fake Kajabi product ${id}`,
      description: seed.description ?? null,
      thumbnailUrl: seed.thumbnailUrl ?? null,
      url: seed.url ?? null,
    });
    return id;
  }

  seedOffer(seed: KajabiOfferSeed = {}): string {
    const id = seed.id ?? this.nextId("kjo");
    this.state.offers.set(id, {
      id,
      title: seed.title ?? `Fake Kajabi offer ${id}`,
      description: seed.description ?? null,
      currency: seed.currency ?? "eur",
      priceInCents: seed.priceInCents ?? 10000,
      imageUrl: seed.imageUrl ?? null,
      productIds: seed.productIds ?? [],
    });
    return id;
  }

  seedCourse(seed: KajabiCourseSeed = {}): string {
    const id = seed.id ?? this.nextId("kjc");
    this.state.courses.set(id, {
      id,
      title: seed.title ?? `Fake Kajabi course ${id}`,
      description: seed.description ?? null,
      thumbnailUrl: seed.thumbnailUrl ?? null,
      offerIds: seed.offerIds ?? [],
    });
    return id;
  }

  seedContact(seed: KajabiContactSeed): string {
    const id = seed.id ?? this.nextId("kjct");
    this.state.contacts.set(id, {
      id,
      name: seed.name ?? seed.email,
      email: seed.email,
      offerIds: seed.offerIds ?? [],
    });
    return id;
  }

  getContact(id: string): ContactRecord | undefined {
    return this.state.contacts.get(id);
  }

  findContactByEmail(email: string): ContactRecord | undefined {
    return [...this.state.contacts.values()].find(
      (contact) => contact.email.toLowerCase() === email.toLowerCase(),
    );
  }

  /** Offer ids currently granted to a contact, in grant order. */
  offersForContact(contactId: string): string[] {
    return [...(this.state.contacts.get(contactId)?.offerIds ?? [])];
  }

  get tokensIssued(): number {
    return this.state.tokensIssued;
  }

  private issueToken(): FakeReply {
    this.state.tokensIssued += 1;

    return {
      status: 200,
      body: {
        access_token: `fake-kajabi-token-${this.state.tokensIssued}`,
        token_type: "bearer",
        expires_in: this.tokenExpiresIn,
      },
    };
  }

  private serializeProduct(product: ProductRecord): Record<string, unknown> {
    return {
      id: product.id,
      type: "products",
      attributes: {
        title: product.title,
        description: product.description,
        thumbnail_url: product.thumbnailUrl,
        url: product.url,
      },
    };
  }

  private serializeOffer(offer: OfferRecord): Record<string, unknown> {
    return {
      id: offer.id,
      type: "offers",
      attributes: {
        title: offer.title,
        description: offer.description,
        currency: offer.currency,
        price_in_cents: offer.priceInCents,
        image_url: offer.imageUrl,
      },
      relationships: {
        products: {
          data: offer.productIds.map((id) => ({ type: "products", id })),
        },
      },
    };
  }

  private serializeCourse(course: CourseRecord): Record<string, unknown> {
    return {
      id: course.id,
      type: "courses",
      attributes: {
        title: course.title,
        description: course.description,
        thumbnail_url: course.thumbnailUrl,
      },
      relationships: {
        offers: {
          data: course.offerIds.map((id) => ({ type: "offers", id })),
        },
      },
    };
  }

  private serializeContact(contact: ContactRecord): Record<string, unknown> {
    return {
      id: contact.id,
      type: "contacts",
      attributes: {
        name: contact.name,
        email: contact.email,
        subscribed: true,
      },
    };
  }

  private retrieveOffer(request: FakeRequest): FakeReply {
    const offer = this.state.offers.get(request.params.id);

    if (!offer) {
      return jsonApiError(404, `Offer ${request.params.id} not found`);
    }

    const included = offer.productIds.flatMap((id) => {
      const product = this.state.products.get(id);
      return product ? [this.serializeProduct(product)] : [];
    });

    return {
      status: 200,
      body: { data: this.serializeOffer(offer), included },
    };
  }

  // Single page: `links.next` is null, which ends the client's pagination loop.
  private listCourses(): FakeReply {
    return {
      status: 200,
      body: {
        data: [...this.state.courses.values()].map((course) =>
          this.serializeCourse(course),
        ),
        links: { next: null },
      },
    };
  }

  private listProducts(): FakeReply {
    return {
      status: 200,
      body: {
        data: [...this.state.products.values()].map((product) =>
          this.serializeProduct(product),
        ),
        links: { next: null },
      },
    };
  }

  private searchContacts(request: FakeRequest): FakeReply {
    const filter = request.input.filter;
    const contains =
      typeof filter === "object" && filter !== null && !Array.isArray(filter)
        ? asString(filter.email_contains)
        : undefined;

    const matches = [...this.state.contacts.values()].filter((contact) =>
      contains
        ? contact.email.toLowerCase().includes(contains.toLowerCase())
        : true,
    );

    return {
      status: 200,
      body: {
        data: matches.map((contact) => this.serializeContact(contact)),
        links: { next: null },
      },
    };
  }

  private createContact(request: FakeRequest): FakeReply {
    const json = request.json;
    const data = isRecord(json) && isRecord(json.data) ? json.data : null;
    const attributes = data && isRecord(data.attributes) ? data.attributes : {};

    const email =
      typeof attributes.email === "string" ? attributes.email : undefined;

    if (!email) {
      return jsonApiError(422, "email is required");
    }

    const id = this.seedContact({
      email,
      name: typeof attributes.name === "string" ? attributes.name : email,
    });

    const contact = this.state.contacts.get(id);

    return {
      status: 201,
      body: { data: contact ? this.serializeContact(contact) : null },
    };
  }

  private grantOffers(request: FakeRequest): FakeReply {
    const contact = this.state.contacts.get(request.params.id);

    if (!contact) {
      return jsonApiError(404, `Contact ${request.params.id} not found`);
    }

    for (const offerId of relationshipIds(request.json)) {
      if (!this.state.offers.has(offerId)) {
        return jsonApiError(404, `Offer ${offerId} not found`);
      }
      if (!contact.offerIds.includes(offerId)) {
        contact.offerIds.push(offerId);
      }
    }

    return {
      status: 200,
      body: {
        data: contact.offerIds.map((id) => ({ type: "offers", id })),
      },
    };
  }

  private revokeOffers(request: FakeRequest): FakeReply {
    const contact = this.state.contacts.get(request.params.id);

    if (!contact) {
      return jsonApiError(404, `Contact ${request.params.id} not found`);
    }

    const revoked = new Set(relationshipIds(request.json));
    contact.offerIds = contact.offerIds.filter((id) => !revoked.has(id));

    return {
      status: 200,
      body: {
        data: contact.offerIds.map((id) => ({ type: "offers", id })),
      },
    };
  }
}
