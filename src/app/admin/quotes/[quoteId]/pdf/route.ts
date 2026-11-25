import { quotePdfResponse } from "@/features/quotes/pdf";
import { requireSysAdmin } from "@/lib/auth/rsc";

type Context = { params: Promise<{ quoteId: string }> };

export const GET = async (_request: Request, context: Context) => {
  await requireSysAdmin();
  const { quoteId } = await context.params;

  return quotePdfResponse(quoteId, {
    canDownload: () => true,
    showStripeErrors: true,
  });
};
