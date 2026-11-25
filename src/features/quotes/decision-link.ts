export type QuoteDecisionKind = "accept" | "decline";

export type QuoteDecisionLink = { quoteId: string; kind: QuoteDecisionKind };

export const CUSTOMER_QUOTES_PATH = "/dashboard/organization/quotes";

const KINDS: QuoteDecisionKind[] = ["accept", "decline"];

export const quoteDecisionPath = (link: QuoteDecisionLink) =>
  `${CUSTOMER_QUOTES_PATH}?${new URLSearchParams({ [link.kind]: link.quoteId })}`;

export function parseQuoteDecisionLink(
  searchParams: Record<string, string | string[] | undefined>,
): QuoteDecisionLink | null {
  for (const kind of KINDS) {
    const quoteId = searchParams[kind];

    if (typeof quoteId === "string" && quoteId) {
      return { quoteId, kind };
    }
  }

  return null;
}
