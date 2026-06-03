/**
 * Script to fix typo in stripe metadata for seat fulfillment.
 * Changes invoice metadata from using "fullfilled" to "fulfilled".
 */
import stripe from "@/lib/integrations/stripe";

export const fixStripeMetadataTypos = async (dryRun = false) => {
  const invoices = await stripe.invoices.list({
    limit: 100,
    expand: ["data.lines"],
  });

  for (const invoice of invoices.data) {
    const metadata = invoice.metadata || {};
    if (metadata.fullfilled) {
      console.log(
        `Found invoice ${invoice.id} with typo in metadata: fullfilled=${metadata.fullfilled}`,
      );
      if (!dryRun) {
        // Correct the typo in metadata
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
