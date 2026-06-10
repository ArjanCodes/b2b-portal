import { writeFileSync } from "node:fs";
import { spec } from "@/api/routers/v0/reference/spec";

writeFileSync("/tmp/old-spec.json", JSON.stringify(spec, null, 2));
console.log("wrote /tmp/old-spec.json");
