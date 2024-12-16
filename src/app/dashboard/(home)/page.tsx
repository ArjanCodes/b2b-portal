import { validateBrowserSession } from "@/lib/auth/session";
import { searchCourses } from "@/lib/crud/courses";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const seats = await searchSeats({ organizationId: user.organizationId });

  const courseIds = new Set(seats.map((seat) => seat.courseId));

  const courses = await searchCourses({
    where: {
      id: {
        in: Array.from(courseIds),
      },
    },
    orderBy: {
      seats: {
        _count: "desc",
      },
    },
  });

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      <div className="grid gap-6">
        <div className="space-y-6"></div>
      </div>
    </main>
  );
}
