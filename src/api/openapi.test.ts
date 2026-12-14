import { describe, expect, it } from "vitest";
import { app } from "@/api";

type Operation = { parameters?: { name: string; in: string }[] };
type Document = { paths: Record<string, Record<string, Operation>> };

describe("the v0 OpenAPI document", () => {
  it("documents every path parameter of every route", async () => {
    const response = await app.request("/api/v0/openapi.json");
    const document = (await response.json()) as Document;

    const missing = Object.entries(document.paths).flatMap(
      ([path, operations]) =>
        Object.entries(operations).flatMap(([method, operation]) =>
          [...path.matchAll(/\{(\w+)\}/g)]
            .map(([, name]) => name)
            .filter(
              (name) =>
                !operation.parameters?.some(
                  (parameter) =>
                    parameter.in === "path" && parameter.name === name,
                ),
            )
            .map((name) => `${method.toUpperCase()} ${path}: ${name}`),
        ),
    );

    expect(Object.keys(document.paths)).toContain(
      "/courses/{id}/seats/{seatId}",
    );
    expect(missing).toEqual([]);
  });

  it("documents the idempotency key of an order", async () => {
    const response = await app.request("/api/v0/openapi.json");
    const document = (await response.json()) as Document;

    expect(document.paths["/orders"]?.post?.parameters).toContainEqual(
      expect.objectContaining({ name: "idempotency-key", in: "header" }),
    );
  });
});
