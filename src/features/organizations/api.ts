import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import type {
  InvoiceFinalizationPolicy,
  SeatAccessPolicy,
} from "@prisma/client";
import { unauthorizedResponse } from "@/api/errors";
import { authMiddleware } from "@/api/middleware/v0/auth";
import type { Env } from "@/api/types";
import { OrganizationSchema } from "@/features/organizations/schema";

const SEAT_ACCESS = {
  INVOICE_FINALIZED: "invoice_finalized",
  PAYMENT_RECEIVED: "payment_received",
} as const satisfies Record<SeatAccessPolicy, string>;

const INVOICE_FINALIZATION = {
  AUTOMATIC: "automatic",
  MANUAL: "manual",
} as const satisfies Record<InvoiceFinalizationPolicy, string>;

const getRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Organization"],
  summary: "Get your organization",
  description:
    "Retrieves the settings of the organization the credentials belong to that decide what an order costs and when its seats are created: its currency, seat access policy, invoice finalization policy and standing discount.",
  responses: {
    200: {
      description: "Your organization",
      content: { "application/json": { schema: OrganizationSchema } },
    },
    401: unauthorizedResponse,
  },
});

const organizationRouter = new OpenAPIHono<Env>();

organizationRouter.use(authMiddleware);

organizationRouter.openapi(getRoute, (c) => {
  const organization = c.get("organization");

  return c.json(
    {
      id: organization.id,
      name: organization.name,
      currency: organization.currency,
      seatAccessPolicy: SEAT_ACCESS[organization.seatAccessPolicy],
      invoiceFinalizationPolicy:
        INVOICE_FINALIZATION[organization.invoiceFinalizationPolicy],
      discountPct: organization.discountPercentage ?? 0,
    },
    200,
  );
});

export { organizationRouter };
