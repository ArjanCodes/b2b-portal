import { Readable } from "node:stream";
import type Stripe from "stripe";
import { downloadQuotePdf, retrieveQuote } from "@/features/quotes/stripe";
import { logger } from "@/lib/helpers/logger";
import { privateDownloadResponse } from "@/lib/helpers/private-download-response";
import { toDomainError } from "@/lib/integrations/stripe-errors";

type Options = {
  canDownload: (quote: Stripe.Quote) => boolean;
  showStripeErrors?: boolean;
};

export const quotePdfResponse = async (
  quoteId: string,
  options: Options,
): Promise<Response> => {
  const { canDownload, showStripeErrors = false } = options;

  try {
    const quote = await retrieveQuote(quoteId);

    if (!quote || !canDownload(quote)) {
      return privateDownloadResponse("Quote not found.", { status: 404 });
    }

    if (quote.status_transitions.finalized_at === null) {
      return privateDownloadResponse("Draft quotes have no PDF.", {
        status: 409,
      });
    }

    const pdf = await downloadQuotePdf(quoteId);
    const filename = (quote.number || quote.id).replace(/[^\w.-]/g, "_");

    return privateDownloadResponse(
      Readable.toWeb(Readable.from(pdf)) as ReadableStream,
      {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${filename}.pdf"`,
        },
      },
    );
  } catch (error) {
    logger.error(error instanceof Error ? error.message : String(error));

    if (!showStripeErrors) {
      return privateDownloadResponse(
        "Could not download the quote PDF. Please try again.",
        { status: 502 },
      );
    }

    const message =
      error instanceof Error ? toDomainError(error).message : "Unknown error";

    return privateDownloadResponse(
      `Could not download the quote PDF: ${message}`,
      { status: 502 },
    );
  }
};
