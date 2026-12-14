import { describe, expect, it } from "vitest";
import { app } from "@/api";

describe("the v0 API reference page", () => {
  it("declares its language", async () => {
    const response = await app.request("/api/v0/reference");

    expect(response.status).toBe(200);
    expect(await response.text()).toMatch(/<html lang="en">/);
  });
});
