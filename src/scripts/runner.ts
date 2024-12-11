import { loadEnvConfig } from "@next/env";
// import { addCreatedAtToUsers } from "./users";
// import { syncProducts } from "./products";

loadEnvConfig(process.cwd());

(async () => {
  // await addCreatedAtToUsers();
  // await syncProducts();

  process.exit(0);
})().catch((err) => {
  console.error(err);
  throw err;
});
