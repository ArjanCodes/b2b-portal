import { describe, expect, it } from "vitest";
import { createOrderActionSchema } from "@/features/orders/schema";
import {
  createQuoteSchema,
  requestQuoteSchema,
} from "@/features/quotes/schema";

const quantitySchemas = {
  "direct orders": createOrderActionSchema.shape.quantity,
  "quote creation": createQuoteSchema.shape.quantity,
  "quote requests": requestQuoteSchema.shape.quantity,
};

describe.each(Object.entries(quantitySchemas))("%s quantity", (_, schema) => {
  it.each([1, 50, 100])("accepts %i seats", (quantity) => {
    expect(schema.safeParse(quantity).success).toBe(true);
  });

  it.each([0, 101, 1.5])("rejects %s seats", (quantity) => {
    expect(schema.safeParse(quantity).success).toBe(false);
  });
});
