import { searchOrganizations } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
import dynamic from "next/dynamic";

const SeatsOverview = dynamic(() =>
  import("@/components/admin/analytics/seats-overview").then(
    (mod) => mod.SeatsOverview,
  ),
);

const SeatsPerOrganization = dynamic(() =>
  import("@/components/admin/analytics/seats-per-organization").then(
    (mod) => mod.SeatsPerOrganization,
  ),
);

const SeatsPerCourseChart = dynamic(() =>
  import("@/components/admin/analytics/seats-per-course").then(
    (mod) => mod.SeatsPerCourseChart,
  ),
);

export const Analytics = async () => {
  const [seats, organizations] = await Promise.all([
    searchSeats({}),
    searchOrganizations({}),
  ]);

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
      const course = acc.find((course) => course.course === curr.courseId);

      if (course) {
        course.amount += 1;
      }

      return acc;
    },
    [
      {
        course: "30DDC",
        amount: seats.filter(
          (seat) => seat.courseId === "66951fb842a33dd06c85e342",
        ).length,
        fill: "hsl(var(--chart-1))",
      },
      {
        course: "NLP",
        amount: seats.filter(
          (seat) => seat.courseId === "66951fb942a33dd06c85e346",
        ).length,
        fill: "hsl(var(--chart-4))",
      },
      {
        course: "TSAM",
        amount: seats.filter(
          (seat) => seat.courseId === "66951fb942a33dd06c85e345",
        ).length,
        fill: "hsl(var(--chart-2))",
      },
      {
        course: "TSDM",
        amount: seats.filter(
          (seat) => seat.courseId === "66951fb842a33dd06c85e343",
        ).length,
        fill: "hsl(var(--chart-3))",
      },
      {
        course: "MINDSET",
        amount: seats.filter(
          (seat) => seat.courseId === "66951fb842a33dd06c85e344",
        ).length,
        fill: "hsl(var(--chart-5))",
      },
    ],
  );

  const seatsPerOrganization = organizations.map((organization, index) => ({
    name: organization.name,
    amount: seats.filter((seat) => seat.organizationId === organization.id)
      .length,
    fill: `hsl(var(--chart-${index + 1}))`,
  }));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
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
      <SeatsPerOrganization chartData={seatsPerOrganization} />
      <SeatsPerCourseChart chartData={seatsPerCourse} />
    </div>
  );
};
