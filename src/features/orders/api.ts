import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { unauthorizedResponse, ValidationErrorSchema } from "@/api/errors";
import { authMiddleware } from "@/api/middleware/v0/auth";
import type { Env } from "@/api/types";
import { finalizesAutomatically } from "@/features/billing/core";
import { getCourseById } from "@/features/courses/db";
import { resolveOrderLine } from "@/features/orders/line";
import {
  placeOrder,
  previewOrder,
  type SeatsWaitFor,
  seatsWaitFor,
} from "@/features/orders/place";
import {
  InvoiceStatusSchema,
  OrderCreateSchema,
  OrderSchema,
} from "@/features/orders/schema";
import { checkOrderLearners } from "@/features/seats/order-learners";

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
    "Orders seats for a course, priced in your organization's currency with its discount and tax, as the order page in the dashboard does. With `dryRun` it only previews the order. Otherwise it places it and returns the invoice: a draft while the order waits for review, or sent with a payment link when your organization's invoices are finalized automatically. The seats are created once the invoice is finalized or paid, as your organization's seat access policy says, and the learners given in `learnerIds` are assigned to them then. A warning says when the seats wait for review or payment.",
  request: {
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
  },
});

const ordersRouter = new OpenAPIHono<Env>();

ordersRouter.use(authMiddleware);

ordersRouter.openapi(placeOrderRoute, async (c) => {
  const organization = c.get("organization");
  const { courseId, quantity, reference, promoCode, learnerIds, dryRun } =
    c.req.valid("json");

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

  return c.json(
    {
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
    },
    200,
  );
});

export { ordersRouter };
