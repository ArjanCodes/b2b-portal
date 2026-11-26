import stripe from "@/lib/integrations/stripe";
import {
  collectPages,
  STRIPE_PAGE_SIZE,
} from "@/lib/integrations/stripe-pagination";

export const fixStripeMetadataTypos = async (dryRun = false) => {
  const invoices = await collectPages((startingAfter) =>
    stripe.invoices.list({
      limit: STRIPE_PAGE_SIZE,
      starting_after: startingAfter,
      expand: ["data.lines"],
    }),
  );

  for (const invoice of invoices) {
    const metadata = invoice.metadata || {};
    if (metadata.fullfilled) {
      console.log(
        `Found invoice ${invoice.id} with typo in metadata: fullfilled=${metadata.fullfilled}`,
      );
      if (!dryRun) {
        const updatedMetadata = { ...metadata };
        updatedMetadata.fulfilled = updatedMetadata.fullfilled;
        delete updatedMetadata.fullfilled;

        await stripe.invoices.update(invoice.id, {
          metadata: updatedMetadata,
        });

        console.log(`Updated invoice ${invoice.id} metadata.`);
      }
    }
  }
};
