import { describe, expect, it } from "vitest";
import { createOrderActionSchema } from "@/features/orders/schema";
import {
  createQuoteSchema,
  requestQuoteSchema,
} from "@/features/quotes/schema";

describe("quote quantity bounds", () => {
  it("shares the exact quantity schema with direct orders", () => {
    expect(createQuoteSchema.shape.quantity).toBe(
      createOrderActionSchema.shape.quantity,
    );
    expect(requestQuoteSchema.shape.quantity).toBe(
      createOrderActionSchema.shape.quantity,
    );
  });
});
