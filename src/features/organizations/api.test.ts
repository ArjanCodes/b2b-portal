import { describe, expect, it, vi } from "vitest";
import { app } from "@/api";
import { hashApiKey } from "../../../tests/helpers/api-key";
import { seedOrganization, signInAsMember } from "../../../tests/helpers/unit";

vi.mock("next/headers", () => import("../../../tests/helpers/next-headers"));

const getOrganization = (headers: Record<string, string> = {}) =>
  app.request("/api/v0/organization", { headers });

describe("GET /organization", () => {
  it("returns the settings that decide what an order costs and when its seats arrive", async () => {
    const { organization } = await signInAsMember({
      name: "Globex",
      currency: "usd",
      seatAccessPolicy: "PAYMENT_RECEIVED",
      invoiceFinalizationPolicy: "AUTOMATIC",
      discountPercentage: 12.5,
    });

    const res = await getOrganization();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      id: organization.id,
      name: "Globex",
      currency: "usd",
      seatAccessPolicy: "payment_received",
      invoiceFinalizationPolicy: "automatic",
      discountPct: 12.5,
    });
  });

  it("reports no standing discount as 0", async () => {
    await signInAsMember();

    const res = await getOrganization();

    expect(await res.json()).toMatchObject({
      seatAccessPolicy: "invoice_finalized",
      invoiceFinalizationPolicy: "manual",
      discountPct: 0,
    });
  });

  it("returns the organization the API key belongs to, not another", async () => {
    await seedOrganization({ name: "Other Corp", discountPercentage: 30 });
    const apiKey = "secret_key_for_acme";
    const organization = await seedOrganization({
      name: "Acme Corp",
      apiKey: await hashApiKey(apiKey),
    });

    const res = await getOrganization({
      "X-APP-ID": organization.appId,
      "X-API-KEY": apiKey,
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      id: organization.id,
      name: "Acme Corp",
      discountPct: 0,
    });
  });

  it("refuses a caller without credentials", async () => {
    await seedOrganization();

    const res = await getOrganization();

    expect(res.status).toBe(401);
  });
});
