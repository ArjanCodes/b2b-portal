import { factory } from "@/api/factory";
import {
  createHandler,
  deleteOneHandler,
  getOneHandler,
  listHandler,
} from "@/api/handlers/v0/seats";
import { authMiddleware } from "@/api/middleware/v0/auth";

const seatsRouter = factory.createApp();

seatsRouter.use(authMiddleware).get("/", ...listHandler);
seatsRouter.use(authMiddleware).post("/", ...createHandler);
seatsRouter.use(authMiddleware).get("/:seatId", ...getOneHandler);
seatsRouter.use(authMiddleware).delete("/:seatId", ...deleteOneHandler);

export { seatsRouter };
