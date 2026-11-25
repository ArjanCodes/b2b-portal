import { customerIdOf } from "@/features/quotes/core";
import { quotePdfResponse } from "@/features/quotes/pdf";
import { requireOrganization } from "@/lib/auth/rsc";
import { privateDownloadResponse } from "@/lib/helpers/private-download-response";

type Context = { params: Promise<{ quoteId: string }> };

export const GET = async (_request: Request, context: Context) => {
  const { organization } = await requireOrganization();
  const { quoteId } = await context.params;
  const { stripeCustomerId } = organization;

  if (!stripeCustomerId) {
    return privateDownloadResponse("Quote not found.", { status: 404 });
  }

  return quotePdfResponse(quoteId, {
    canDownload: (quote) => customerIdOf(quote) === stripeCustomerId,
  });
};
