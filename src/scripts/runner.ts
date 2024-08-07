import { loadEnvConfig } from "@next/env";
import { syncProducts } from "./products";

loadEnvConfig(process.cwd());

(async () => {
  await syncProducts();
  process.exit(0);
})().catch((err) => {
  console.error(err);
  throw err;
});
