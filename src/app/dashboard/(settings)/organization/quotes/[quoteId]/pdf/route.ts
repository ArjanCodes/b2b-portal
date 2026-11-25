import { customerIdOf } from "@/features/quotes/core";
import { quotePdfResponse } from "@/features/quotes/pdf";
import { requireOrganization } from "@/lib/auth/rsc";

type Context = { params: Promise<{ quoteId: string }> };

export const GET = async (_request: Request, context: Context) => {
  const { organization } = await requireOrganization();
  const { quoteId } = await context.params;
  const { stripeCustomerId } = organization;

  return quotePdfResponse(
    quoteId,
    (quote) =>
      stripeCustomerId !== null && customerIdOf(quote) === stripeCustomerId,
  );
};
