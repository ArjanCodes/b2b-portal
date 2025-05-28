import { factory } from "@/api/factory";
import {
  createHandler,
  deleteOneHandler,
  getOneHandler,
  listHandler,
  updateHandler,
} from "@/api/handlers/v0/learners";
import { authMiddleware } from "@/api/middleware/v0/auth";

const learnersRouter = factory
  .createApp()
  .use(authMiddleware)
  .get("/", ...listHandler)
  .post("/", ...createHandler)
  .get("/:id", ...getOneHandler)
  .put("/:id", ...updateHandler) // Assuming update uses the same handler as create
  .delete("/:id", ...deleteOneHandler);

export { learnersRouter };
