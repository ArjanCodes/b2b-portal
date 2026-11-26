/**
 * Canonical route keys for the fake services, in the "METHOD pattern" shape
 * used by the fault and traffic APIs (failNext, failNth, requestCount,
 * lastRequest). Specs and fakes reference these constants instead of
 * re-declaring the strings, so a typo cannot silently address a route that
 * does not exist.
 */

export const KAJABI_PREFIX = "/kajabi/v1";
export const SCALEWAY_TEM_PREFIX = "/transactional-email/v1alpha1";
export const TEAMS_PREFIX = "/teams";

export const STRIPE_ROUTES = {
  createCustomer: "POST /v1/customers",
  getCustomer: "GET /v1/customers/:id",
  updateCustomer: "POST /v1/customers/:id",
  deleteCustomer: "DELETE /v1/customers/:id",
  listTaxIds: "GET /v1/customers/:customer/tax_ids",
  createTaxId: "POST /v1/customers/:customer/tax_ids",
  deleteTaxId: "DELETE /v1/customers/:customer/tax_ids/:id",
  searchProducts: "GET /v1/products/search",
  listProducts: "GET /v1/products",
  createProduct: "POST /v1/products",
  getProduct: "GET /v1/products/:id",
  listPrices: "GET /v1/prices",
  listInvoices: "GET /v1/invoices",
  createInvoice: "POST /v1/invoices",
  getInvoice: "GET /v1/invoices/:id",
  updateInvoice: "POST /v1/invoices/:id",
  addInvoiceLines: "POST /v1/invoices/:id/add_lines",
  finalizeInvoice: "POST /v1/invoices/:id/finalize",
  sendInvoice: "POST /v1/invoices/:id/send",
  listInvoiceItems: "GET /v1/invoiceitems",
  createInvoiceItem: "POST /v1/invoiceitems",
  deleteInvoiceItem: "DELETE /v1/invoiceitems/:id",
  listQuotes: "GET /v1/quotes",
  createQuote: "POST /v1/quotes",
  getQuote: "GET /v1/quotes/:id",
  finalizeQuote: "POST /v1/quotes/:id/finalize",
  acceptQuote: "POST /v1/quotes/:id/accept",
  cancelQuote: "POST /v1/quotes/:id/cancel",
  getQuotePdf: "GET /v1/quotes/:id/pdf",
  createCoupon: "POST /v1/coupons",
  getCoupon: "GET /v1/coupons/:id",
  listPromotionCodes: "GET /v1/promotion_codes",
} as const;

export const KAJABI_ROUTES = {
  token: `POST ${KAJABI_PREFIX}/oauth/token`,
  getOffer: `GET ${KAJABI_PREFIX}/offers/:id`,
  listCourses: `GET ${KAJABI_PREFIX}/courses`,
  listProducts: `GET ${KAJABI_PREFIX}/products`,
  listContacts: `GET ${KAJABI_PREFIX}/contacts`,
  createContact: `POST ${KAJABI_PREFIX}/contacts`,
  grantOffer: `POST ${KAJABI_PREFIX}/contacts/:id/relationships/offers`,
  revokeOffer: `DELETE ${KAJABI_PREFIX}/contacts/:id/relationships/offers`,
} as const;

export const SCALEWAY_ROUTES = {
  sendEmail: `POST ${SCALEWAY_TEM_PREFIX}/regions/:region/emails`,
} as const;

export const TEAMS_ROUTES = {
  webhook: `POST ${TEAMS_PREFIX}/webhook`,
} as const;

type RouteValues<T> = T[keyof T];

export type RouteKey =
  | RouteValues<typeof STRIPE_ROUTES>
  | RouteValues<typeof KAJABI_ROUTES>
  | RouteValues<typeof SCALEWAY_ROUTES>
  | RouteValues<typeof TEAMS_ROUTES>;
