import { factory } from "@/api/factory";
import { createHandler, listHandler } from "@/api/handlers/v0/learners";
import { authMiddleware } from "@/api/middleware/v0/auth";

const learnersRouter = factory
  .createApp()
  .use(authMiddleware)
  .get("/", ...listHandler)
  .post("/", ...createHandler);

export { learnersRouter };
