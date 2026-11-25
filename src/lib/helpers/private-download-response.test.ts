import { describe, expect, it } from "vitest";
import { privateDownloadResponse } from "./private-download-response";

describe("privateDownloadResponse", () => {
  it("sets private, no-store and keeps the caller's headers and status", async () => {
    const response = privateDownloadResponse("body", {
      status: 409,
      headers: { "Content-Type": "application/pdf" },
    });

    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.status).toBe(409);
    expect(await response.text()).toBe("body");
  });

  it("overrides a cacheable Cache-Control header from the caller", () => {
    const response = privateDownloadResponse(null, {
      headers: { "Cache-Control": "public, max-age=3600" },
    });

    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
