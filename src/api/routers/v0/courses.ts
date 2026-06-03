import { factory } from "@/api/factory";
import { getOneHandler, listHandler } from "@/api/handlers/v0/courses";
import { seatsRouter } from "@/features/seats/api";

const courseRouter = factory
  .createApp()
  .get("/", ...listHandler)
  .get("/:id", ...getOneHandler)
  .route("/:id/seats", seatsRouter);

export { courseRouter };
