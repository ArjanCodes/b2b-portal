import { createRoute, OpenAPIHono, type z } from "@hono/zod-openapi";
import type { Organization } from "@prisma/client";
import { HTTPException } from "hono/http-exception";
import type Stripe from "stripe";
import {
  ErrorSchema,
  unauthorizedResponse,
  ValidationErrorSchema,
} from "@/api/errors";
import { authMiddleware } from "@/api/middleware/v0/auth";
import type { Env } from "@/api/types";
import { finalizesAutomatically, toInvoiceView } from "@/features/billing/core";
import { findInvoice, listLatestInvoices } from "@/features/billing/stripe";
import { getCourseById, getCoursesByStripeIds } from "@/features/courses/db";
import {
  claimOrderKey,
  releaseOrderKey,
  storeOrderKeyResponse,
} from "@/features/orders/db";
import { resolveOrderLine } from "@/features/orders/line";
import {
  placeOrder,
  previewOrder,
  type SeatsWaitFor,
  seatsWaitFor,
} from "@/features/orders/place";
import {
  InvoiceIdParamSchema,
  InvoiceListQuerySchema,
  InvoiceSchema,
  InvoiceStatusSchema,
  InvoiceSummarySchema,
  OrderCreateSchema,
  OrderIdempotencyHeadersSchema,
  OrderSchema,
} from "@/features/orders/schema";
import { getInvoiceSeats } from "@/features/seats/db";
import { checkOrderLearners } from "@/features/seats/order-learners";
import { sha256Hex } from "@/lib/auth/crypto";

const seatsWaitWarning = (waitsFor: SeatsWaitFor, learners: number) => {
  const until =
    waitsFor === "payment"
      ? "once the invoice is paid"
      : "once the invoice is finalized after review";
  return {
    code: `seats_wait_for_${waitsFor}` as const,
    message:
      learners > 0
        ? `The seats are created, and the learners assigned, ${until}.`
        : `The seats are created ${until}.`,
  };
};

const placeOrderRoute = createRoute({
  method: "post",
  path: "/",
  tags: ["Orders"],
  summary: "Order course seats",
  description:
    "Orders seats for a course, priced in your organization's currency with its discount and tax, as the order page in the dashboard does. With `dryRun` it only previews the order. Otherwise it places it and returns the invoice: a draft while the order waits for review, or sent with a payment link when your organization's invoices are finalized automatically. The seats are created once the invoice is finalized or paid, as your organization's seat access policy says, and the learners given in `learnerIds` are assigned to them then. A warning says when the seats wait for review or payment. Send an `Idempotency-Key` to make retrying safe: a retry with the same key returns the order already placed instead of placing another.",
  request: {
    headers: OrderIdempotencyHeadersSchema,
    body: {
      description: "The order",
      content: { "application/json": { schema: OrderCreateSchema } },
    },
  },
  responses: {
    200: {
      description: "The previewed or placed order",
      content: { "application/json": { schema: OrderSchema } },
    },
    400: {
      description:
        "Invalid request body, an unknown course, a course not sold in your currency, an invalid promotion code, more learners than seats, an unknown learner, or a learner who already holds a seat for the course",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    409: {
      description:
        "Another request with the same `Idempotency-Key` is placing its order right now: retry it shortly",
      content: { "application/json": { schema: ErrorSchema } },
    },
    422: {
      description:
        "The `Idempotency-Key` was already used for a different order",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

const fromUnix = (seconds: number) => new Date(seconds * 1000).toISOString();

export const toInvoiceSummary = (invoice: Stripe.Invoice) => {
  const view = toInvoiceView(invoice);
  return {
    id: view.id,
    number: invoice.number,
    status: InvoiceStatusSchema.parse(view.status),
    currency: view.currency,
    total: view.amountTotal,
    amountDue: view.amountDue,
    reference: view.reference,
    createdAt: fromUnix(view.createdAt),
    dueDate: view.dueDate === null ? null : fromUnix(view.dueDate),
    paymentUrl: view.hostedInvoiceUrl,
  };
};

const sumAmounts = (items: { amount: number }[] | null | undefined) =>
  (items ?? []).reduce((sum, item) => sum + item.amount, 0);

const toInvoiceDetail = async (
  invoice: Stripe.Invoice,
  organizationId: string,
) => {
  const lines = invoice.lines?.data ?? [];
  const productIds = lines.flatMap((line) => {
    const product = line.pricing?.price_details?.product;
    return product ? [product] : [];
  });
  const [courses, seats] = await Promise.all([
    productIds.length ? getCoursesByStripeIds(productIds) : [],
    getInvoiceSeats({ organizationId, stripeInvoiceId: invoice.id }),
  ]);
  const courseIdByProduct = new Map(
    courses.map((course) => [course.stripeProductId, course.id]),
  );

  return {
    ...toInvoiceSummary(invoice),
    subtotal: invoice.subtotal,
    discount: sumAmounts(invoice.total_discount_amounts),
    tax: sumAmounts(invoice.total_taxes),
    amountPaid: invoice.amount_paid,
    pdfUrl: invoice.invoice_pdf ?? null,
    lines: lines.map((line) => {
      const product = line.pricing?.price_details?.product;
      return {
        courseId: (product && courseIdByProduct.get(product)) ?? null,
        description: line.description,
        quantity: line.quantity,
        amount: line.amount,
      };
    }),
    seats,
  };
};

const listInvoicesRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Orders"],
  summary: "List invoices",
  description:
    "Lists your organization's invoices, newest first: the orders placed through the API or the dashboard, and the quotes accepted.",
  request: { query: InvoiceListQuerySchema },
  responses: {
    200: {
      description: "Your organization's newest invoices",
      content: {
        "application/json": { schema: InvoiceSummarySchema.array() },
      },
    },
    400: {
      description: "Invalid limit",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
  },
});

const getInvoiceRoute = createRoute({
  method: "get",
  path: "/{id}",
  tags: ["Orders"],
  summary: "Get an invoice",
  description:
    "Retrieves one of your organization's invoices: its status, lines, totals, payment link and the seats it created.",
  request: { params: InvoiceIdParamSchema },
  responses: {
    200: {
      description: "The invoice",
      content: { "application/json": { schema: InvoiceSchema } },
    },
    400: {
      description: "Invalid invoice id",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
    404: {
      description: "Invoice not found",
      content: { "application/json": { schema: ErrorSchema } },
    },
  },
});

type OrderRequest = z.infer<typeof OrderCreateSchema>;
type OrderResponse = z.infer<typeof OrderSchema>;

async function submitOrder(
  organization: Organization,
  {
    courseId,
    quantity,
    reference,
    promoCode,
    learnerIds,
    dryRun,
  }: OrderRequest,
): Promise<OrderResponse> {
  const line = await resolveOrderLine(
    organization,
    await getCourseById(courseId),
    { promoCode, invalidPromo: "reject" },
  );
  await checkOrderLearners({
    organizationId: organization.id,
    courseId: line.course.id,
    learnerIds,
    quantity,
  });
  const pricing = await previewOrder(organization, line, quantity);

  const invoice = dryRun
    ? null
    : await placeOrder(organization, line, {
        quantity,
        reference,
        learnerIds,
      });
  // A dry run predicts the status the placed invoice would have.
  const invoiceStatus = invoice
    ? InvoiceStatusSchema.parse(invoice.status ?? "draft")
    : finalizesAutomatically(organization)
      ? "open"
      : "draft";
  const waitsFor = seatsWaitFor(organization, invoiceStatus);

  return {
    dryRun,
    courseId: line.course.id,
    currency: line.price.currency,
    quantity: pricing.quantity,
    unitPrice: pricing.unitPrice,
    discount: pricing.discount,
    subtotal: pricing.subtotal,
    tax: pricing.tax,
    total: pricing.total,
    learnerIds,
    warnings: waitsFor ? [seatsWaitWarning(waitsFor, learnerIds.length)] : [],
    invoice: invoice && {
      id: invoice.id,
      number: invoice.number,
      status: invoiceStatus,
      total: invoice.total,
      paymentUrl: invoice.hosted_invoice_url ?? null,
    },
  };
}

/**
 * Places the order once per idempotency key: a request with a key already
 * used gets the first order's response, and nothing is placed again.
 */
async function submitOrderOnce(
  organization: Organization,
  key: string,
  request: OrderRequest,
): Promise<OrderResponse> {
  const ref = { organizationId: organization.id, key };
  const claim = await claimOrderKey(ref, sha256Hex(JSON.stringify(request)));

  switch (claim.status) {
    case "placed":
      return OrderSchema.parse(claim.response);
    case "held":
      throw new HTTPException(409, {
        message:
          "An order with this idempotency key is being placed. Retry the request shortly.",
      });
    case "mismatch":
      throw new HTTPException(422, {
        message: "This idempotency key was already used for a different order.",
      });
  }

  let response: OrderResponse;
  try {
    response = await submitOrder(organization, request);
  } catch (error) {
    await releaseOrderKey(ref, claim.claimedAt);
    throw error;
  }
  await storeOrderKeyResponse(ref, claim.claimedAt, response);
  return response;
}

const ordersRouter = new OpenAPIHono<Env>();

ordersRouter.use(authMiddleware);

ordersRouter.openapi(placeOrderRoute, async (c) => {
  const organization = c.get("organization");
  const request = c.req.valid("json");
  const key = c.req.valid("header")["idempotency-key"];

  // A dry run places nothing, so it needs no key.
  const response =
    key && !request.dryRun
      ? await submitOrderOnce(organization, key, request)
      : await submitOrder(organization, request);

  return c.json(response, 200);
});

ordersRouter.openapi(listInvoicesRoute, async (c) => {
  const { stripeCustomerId } = c.get("organization");
  const { limit } = c.req.valid("query");

  const invoices = stripeCustomerId
    ? await listLatestInvoices(stripeCustomerId, limit)
    : [];

  return c.json(invoices.map(toInvoiceSummary), 200);
});

ordersRouter.openapi(getInvoiceRoute, async (c) => {
  const organization = c.get("organization");
  const { id } = c.req.valid("param");

  const invoice = organization.stripeCustomerId ? await findInvoice(id) : null;
  if (!invoice || invoice.customer !== organization.stripeCustomerId) {
    throw new HTTPException(404, { message: "Invoice not found" });
  }

  return c.json(await toInvoiceDetail(invoice, organization.id), 200);
});

export { ordersRouter };
