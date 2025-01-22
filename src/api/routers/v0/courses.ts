import { factory } from "@/api/factory";
import { getOneHandler, listHandler } from "@/api/handlers/v0/courses";
import { seatsRouter } from "./seats";

const courseRouter = factory
  .createApp()
  .get("/", ...listHandler)
  .get("/:id", ...getOneHandler)
  .route("/:id/seats", seatsRouter);

export { courseRouter };
