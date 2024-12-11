import {
  validateApiCredentialsSession,
  validateBrowserSession,
} from "@/lib/auth/session";
import { getCourseById, searchCourses } from "@/lib/crud/courses";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
import { Organization } from "@prisma/client";
import { apiReference } from "@scalar/hono-api-reference";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { createMiddleware } from "hono/factory";
import { handle } from "hono/vercel";
import { spec } from "../../v0/reference/spec";

export const runtime = "nodejs";

type Variables = {
  organization: Organization;
};

const app = new Hono<{
  Variables: Variables;
}>().basePath("/api/v1");

app.use("/api/v1", cors());

app.get("/courses", async (c) => {
  const courses = await searchCourses({
    select: {
      id: true,
      name: true,
      description: true,
      prices: {
        select: {
          stripePriceId: false,
          amount: true,
          currency: true,
        },
      },
      imageUrl: false,
      stripeProductId: false,
      metadata: false,
    },
  });

  return c.json({
    courses: courses || [],
  });
});

app.get("/courses/:id", async (c) => {
  const courses = await searchCourses({
    where: {
      id: c.req.param("id"),
    },
    select: {
      id: true,
      name: true,
      description: true,
      prices: {
        select: {
          stripePriceId: false,
          amount: true,
          currency: true,
        },
      },
      imageUrl: false,
      stripeProductId: false,
      metadata: false,
    },
  });

  return c.json({
    courses: courses || [],
  });
});

const authMiddleware = createMiddleware(async (c, next) => {
  const { user } = await validateBrowserSession();
  if (user) {
    c.set("organization", await getOrganizationById(user.organizationId));
    return next();
  }

  // If browser session is invalid, check API session
  const appId = c.req.header("X-APP-ID") || "";
  const apiKey = c.req.header("X-API-KEY") || "";
  const organization = await validateApiCredentialsSession(appId, apiKey);
  if (!organization) {
    return c.json({ message: "Unauthorized" }, { status: 401 });
  }
  c.set("organization", organization);
  return next();
});

app.use(authMiddleware).get("/courses/:id/seats", async (c) => {
  const courseId = c.req.param("id");
  if (!courseId) {
    return c.json({ message: "Course ID is required" }, { status: 400 });
  }

  const course = await getCourseById(courseId);

  if (!course) {
    return c.json({ message: "Course not found" }, { status: 404 });
  }

  const organization = c.get("organization");

  const seats = await searchSeats({
    organizationId: organization.id,
    courseId: courseId,
  });

  return c.json({
    seats,
  });
});

app.use(authMiddleware).post("/courses/:id/seats", async (c) => {});

app.use(authMiddleware).get("/courses/:courseId/seats/:seatId", async (c) => {
  const courseId = c.req.param("courseId");
  const seatId = c.req.param("seatId");

  if (!courseId || !seatId) {
    return c.json(
      { message: "Course ID and Seat ID are required" },
      { status: 400 },
    );
  }

  const course = await getCourseById(courseId);

  if (!course) {
    return c.json({ message: "Course not found" }, { status: 404 });
  }

  const organization = c.get("organization");

  const seats = await searchSeats({
    courseId,
    id: seatId,
    organizationId: organization.id,
  });

  if (seats.length === 0) {
    return c.json({ message: "Seat not found" }, { status: 404 });
  }

  const seat = seats[0];

  return c.json({
    seat,
  });
});

const config = {
  theme: "deepSpace" as const,
  hideDownloadButton: true,
  defaultOpenAllTags: true,
  authentication: {},
  spec: {
    content: spec,
  },
  metaData: {
    title: "ArjanCodes Business API Reference",
    description:
      "The ArjanCodes Business API provides access to a variety of resources for managing your organization's courses and seats. This API is designed to be used by authenticated users who have access to an organization's data.",
  },
};

app.get("/reference", apiReference(config));

export const GET = handle(app);
