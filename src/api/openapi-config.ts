import type { OpenAPIHono } from "@hono/zod-openapi";
import type { Env } from "@/api/types";
import { config } from "@/config";

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "ArjanCodes Business API",
    description:
      "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses, seats and orders. This API is designed to be used by authenticated users who have access to an organization's data.",
    version: "0.1.0",
    contact: {
      name: "ArjanCodes Business support",
      url: "https://arjancodes.com/teams",
      email: "support@arjancodes.com",
    },
  },
  servers: [
    {
      url: `${config.url}/api/v0`,
      description: "The production server",
    },
  ],
  tags: [
    {
      name: "Authentication",
      description: `To access the API, you need to retrieve your credentials at [ArjanCodes Business Dashboard](${config.url}).`,
    },
    {
      name: "Courses",
      description: "You can view the courses available for your organization.",
    },
    {
      name: "Seats",
      description:
        "Seats are the number of available slots for a course. Here, you can manage seats for your organization. This requires valid API credentials.",
    },
    {
      name: "Learners",
      description:
        "Learners are users within your organization. You can create, view, and manage learners who can be assigned to course seats.",
    },
    {
      name: "Orders",
      description:
        "Order seats for a course, or preview what an order costs first, and follow your invoices to the seats they created. This requires valid API credentials.",
    },
    {
      name: "Quotes",
      description:
        "Read the quotes made for your organization and accept one into an invoice. This requires valid API credentials.",
    },
    {
      name: "Organization",
      description:
        "Read your organization's settings that decide what an order costs and when its seats are created. This requires valid API credentials.",
    },
  ],
  security: [
    {
      appId: [],
      apiKey: [],
    },
  ],
};

export function registerSecuritySchemes(app: OpenAPIHono<Env>) {
  app.openAPIRegistry.registerComponent("securitySchemes", "appId", {
    type: "apiKey",
    in: "header",
    name: "X-APP-ID",
  });
  app.openAPIRegistry.registerComponent("securitySchemes", "apiKey", {
    type: "apiKey",
    in: "header",
    name: "X-API-KEY",
  });
}
