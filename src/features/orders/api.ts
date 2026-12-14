import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { unauthorizedResponse, ValidationErrorSchema } from "@/api/errors";
import { authMiddleware } from "@/api/middleware/v0/auth";
import type { Env } from "@/api/types";
import { getCourseById } from "@/features/courses/db";
import { resolveOrderLine } from "@/features/orders/line";
import { placeOrder, previewOrder } from "@/features/orders/place";
import {
  InvoiceStatusSchema,
  OrderCreateSchema,
  OrderSchema,
} from "@/features/orders/schema";

const placeOrderRoute = createRoute({
  method: "post",
  path: "/",
  tags: ["Orders"],
  summary: "Order course seats",
  description:
    "Orders seats for a course, priced in your organization's currency with its discount and tax, as the order page in the dashboard does. With `dryRun` it only previews the order. Otherwise it places it and returns the invoice: a draft while the order waits for review, or sent with a payment link when your organization's invoices are finalized automatically. The seats are created once the invoice is finalized or paid, as your organization's seat access policy says.",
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
        "Invalid request body, an unknown course, a course not sold in your currency, or an invalid promotion code",
      content: { "application/json": { schema: ValidationErrorSchema } },
    },
    401: unauthorizedResponse,
  },
});

const ordersRouter = new OpenAPIHono<Env>();

ordersRouter.use(authMiddleware);

ordersRouter.openapi(placeOrderRoute, async (c) => {
  const organization = c.get("organization");
  const { courseId, quantity, reference, promoCode, dryRun } =
    c.req.valid("json");

  const line = await resolveOrderLine(
    organization,
    await getCourseById(courseId),
    { promoCode, invalidPromo: "reject" },
  );
  const pricing = await previewOrder(organization, line, quantity);

  const invoice = dryRun
    ? null
    : await placeOrder(organization, line, { quantity, reference });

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
      invoice: invoice && {
        id: invoice.id,
        number: invoice.number,
        status: InvoiceStatusSchema.parse(invoice.status ?? "draft"),
        total: invoice.total,
        paymentUrl: invoice.hosted_invoice_url ?? null,
      },
    },
    200,
  );
});

export { ordersRouter };
