import { searchOrganizations } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
import { SeatsOverview } from "./seats-overview";
import { SeatsPerCourseChart } from "./seats-per-course";
import { SeatsPerOrganization } from "./seats-per-organization";

export const Analytics = async () => {
  const seats = await searchSeats({});
  const organizations = await searchOrganizations({});

  const assignedSeats = seats.filter((seat) => seat.assignedAt);
  const remainingSeats = seats.filter((seat) => !seat.assignedAt);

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
            amount: assignedSeats.length,
            fill: "hsl(var(--chart-1))",
          },
          {
            title: "Remaining",
            amount: remainingSeats.length,
            fill: "hsl(var(--chart-2))",
          },
        ]}
      />
      <SeatsPerOrganization chartData={seatsPerOrganization} />
      <SeatsPerCourseChart chartData={seatsPerCourse} />
    </div>
  );
};
