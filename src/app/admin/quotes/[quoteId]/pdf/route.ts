import { Readable } from "node:stream";
import { downloadQuotePdf, retrieveQuote } from "@/features/quotes/stripe";
import { requireSysAdmin } from "@/lib/auth/rsc";
import { logger } from "@/lib/helpers/logger";
import { privateDownloadResponse } from "@/lib/helpers/private-download-response";
import { toDomainError } from "@/lib/integrations/stripe-errors";

type Context = { params: Promise<{ quoteId: string }> };

export const GET = async (_request: Request, context: Context) => {
  await requireSysAdmin();
  const { quoteId } = await context.params;

  try {
    const quote = await retrieveQuote(quoteId);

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
    const message =
      error instanceof Error ? toDomainError(error).message : "Unknown error";

    return privateDownloadResponse(
      `Could not download the quote PDF: ${message}`,
      {
        status: 502,
      },
    );
  }
};
