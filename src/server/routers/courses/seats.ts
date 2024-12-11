import { getCourseById } from "@/lib/crud/courses";
import { searchSeats } from "@/lib/crud/seats";
import { Organization } from "@prisma/client";
import { Hono } from "hono";

type Variables = {
  organization: Organization;
};

const courseSeatsRouter = new Hono<{
  Variables: Variables;
}>();

courseSeatsRouter.get("/seats", async (c) => {
  const courseId = c.req.param("id");
  if (!courseId) {
    return c.json({ message: "Course ID is required" }, { status: 400 });
  }

  const course = await getCourseById(courseId);

  if (!course) {
    return c.json({ message: "Course not found" }, { status: 404 });
  }

  const organization = c.get("organization");

  const seats = await searchSeats({
    organizationId: organization.id,
    courseId: courseId,
  });

  return c.json({
    seats,
  });
});

courseSeatsRouter.post("/seats", async (c) => {});

courseSeatsRouter.get("/seats/:seatId", async (c) => {
  const courseId = c.req.param("courseId");
  const seatId = c.req.param("seatId");

  if (!courseId || !seatId) {
    return c.json(
      { message: "Course ID and Seat ID are required" },
      { status: 400 },
    );
  }

  const course = await getCourseById(courseId);

  if (!course) {
    return c.json({ message: "Course not found" }, { status: 404 });
  }

  const organization = c.get("organization");

  const seats = await searchSeats({
    courseId,
    id: seatId,
    organizationId: organization.id,
  });

  if (seats.length === 0) {
    return c.json({ message: "Seat not found" }, { status: 404 });
  }

  const seat = seats[0];

  return c.json({
    seat,
  });
});

export { courseSeatsRouter };
