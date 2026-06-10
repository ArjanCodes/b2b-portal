import type { OpenAPIHono } from "@hono/zod-openapi";
import type { Env } from "@/api/types";
import { config } from "@/config";

/**
 * The static base of the generated OpenAPI document — everything that is not
 * derived from a route definition (info, servers, tags, the global security
 * default). Ported verbatim from the old hand-written `spec.ts` so the produced
 * document stays comparable field-for-field.
 */
export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "ArjanCodes Business API",
    description:
      "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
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
  ],
  security: [
    {
      appId: [],
      apiKey: [],
    },
  ],
};

/**
 * Registers the two header API-key security schemes (`appId`, `apiKey`) on the
 * given app's OpenAPI registry. These are the credentials documented in the old
 * spec's `components.securitySchemes`.
 */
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
