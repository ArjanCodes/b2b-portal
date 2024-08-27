import { LatestSeatsTable } from "@/components/dashboard/analytics/latest-seats";
import { SeatsOverview } from "@/components/dashboard/analytics/seats-overview";
import { SeatsPerCourseChart } from "@/components/dashboard/analytics/seats-per-course";
import { validateLuciaSession } from "@/lib/auth";
import { searchSeats } from "@/lib/crud/seats";
import { redirect } from "next/navigation";

export default async function Page() {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const seats = await searchSeats({
    organizationId: user.organizationId,
  });

  const { assigned, remaining } = seats.reduce(
    (acc, seat) => {
      if (seat.assignedAt) {
        acc.assigned += 1;
      } else {
        acc.remaining += 1;
      }
      return acc;
    },
    { assigned: 0, remaining: 0 },
  );

  const seatsPerCourse = seats.reduce(
    (acc, curr) => {
      const course = acc.find((course) => course.course === curr.productId);

      if (course) {
        course.amount += 1;
      }

      return acc;
    },
    [
      {
        course: "30DDC",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb842a33dd06c85e342",
        ).length,
        fill: "hsl(var(--chart-1))",
      },
      {
        course: "NLP",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb942a33dd06c85e346",
        ).length,
        fill: "hsl(var(--chart-4))",
      },
      {
        course: "TSAM",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb942a33dd06c85e345",
        ).length,
        fill: "hsl(var(--chart-2))",
      },
      {
        course: "TSDM",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb842a33dd06c85e343",
        ).length,
        fill: "hsl(var(--chart-3))",
      },
      {
        course: "MINDSET",
        amount: seats.filter(
          (seat) => seat.productId === "66951fb842a33dd06c85e344",
        ).length,
        fill: "hsl(var(--chart-5))",
      },
    ],
  );

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-8 lg:p-6">
      <div className="grid gap-6">
        <div className="pb-4">
          <h2 className="text-2xl font-semibold">Welcome back, {user.name}!</h2>
          <p className="text-base text-muted-foreground">
            Here&apos;s a quick overview of your account. You can view your
            total seats and seats per course below. To view more details, click
            on the buttons to navigate to the respective pages.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SeatsOverview
            chartData={[
              {
                title: "Assigned",
                amount: assigned,
                fill: "hsl(var(--chart-1))",
              },
              {
                title: "Remaining",
                amount: remaining,
                fill: "hsl(var(--chart-2))",
              },
            ]}
          />
          <SeatsPerCourseChart chartData={seatsPerCourse} />
        </div>
        <div>
          <LatestSeatsTable />
        </div>
      </div>
    </main>
  );
}
