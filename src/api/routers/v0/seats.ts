import { factory } from "@/api/factory";
import {
  createHandler,
  deleteOneHandler,
  getOneHandler,
  listHandler,
  updateOneHandler,
} from "@/api/handlers/v0/seats";
import { authMiddleware } from "@/api/middleware/v0/auth";

const seatsRouter = factory
  .createApp()
  .use(authMiddleware)
  .get("/", ...listHandler)
  .post("/", ...createHandler)
  .get("/:seatId", ...getOneHandler)
  .put("/:seatId", ...updateOneHandler)
  .delete("/:seatId", ...deleteOneHandler);

export { seatsRouter };
