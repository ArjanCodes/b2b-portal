import { loadEnvConfig } from "@next/env";
import { fixStripeMetadataTypos } from "./seats";
// import { addCreatedAtToOrganizations } from "./organizations";
// import { addCreatedAtToUsers } from "./users";
// import { syncProducts } from "./products";

loadEnvConfig(process.cwd());

(async () => {
  // await addCreatedAtToUsers();
  // await syncProducts();
  // await addCreatedAtToOrganizations();
  await fixStripeMetadataTypos(false);

  process.exit(0);
})().catch((err) => {
  console.error(err);
  throw err;
});
