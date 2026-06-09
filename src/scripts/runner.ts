import { loadEnvConfig } from "@next/env";
import { populateBillingEmails } from "./populate-billing-email";

// import { addCreatedAtToOrganizations } from "./organizations";
// import { addCreatedAtToUsers } from "./users";
// import { syncProducts } from "./products";

loadEnvConfig(process.cwd());

(async () => {
  // await addCreatedAtToUsers();
  // await syncProducts();
  // await addCreatedAtToOrganizations();
  // await fixStripeMetadataTypos(false);
  await populateBillingEmails(true);

  process.exit(0);
})().catch((err) => {
  console.error(err);
  throw err;
});
