import { describe, expect, it } from "vitest";
import {
  parseQuoteDecisionLink,
  quoteDecisionPath,
} from "@/features/quotes/decision-link";

describe("quote decision links", () => {
  it.each(["accept", "decline"] as const)("round-trips %s", (kind) => {
    const path = quoteDecisionPath({ quoteId: "qt_1", kind });
    const url = new URL(path, "https://portal.test");

    expect(url.pathname).toBe("/dashboard/organization/quotes");
    expect(
      parseQuoteDecisionLink(Object.fromEntries(url.searchParams)),
    ).toEqual({ quoteId: "qt_1", kind });
  });

  it.each([
    {},
    { accept: "" },
    { accept: ["qt_1", "qt_2"] },
    { quote: "qt_1" },
  ])("opens nothing for %j", (searchParams) => {
    expect(parseQuoteDecisionLink(searchParams)).toBeNull();
  });
});
