import { CourseCard } from "@/components/dashboard/home/course-card";
import { GetStarted } from "@/components/dashboard/home/get-started";
import { WelcomeCard } from "@/components/dashboard/home/welcome-card";
import { validateBrowserSession } from "@/lib/auth/session";
import { searchCourses } from "@/lib/crud/courses";
import { searchLearners } from "@/lib/crud/learners";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
import stripe from "@/lib/stripe";
import { redirect } from "next/navigation";
import Stripe from "stripe";

export default async function Page() {
  const { user } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    redirect("/auth/login");
  }

  const stripeCustomer = (await stripe.customers.retrieve(
    organization.stripeCustomerId!,
    { expand: ["tax_ids"] },
  )) as Stripe.Customer;

  if (!stripeCustomer) {
    redirect("/auth/login");
  }

  const [learners, invoices, seats] = await Promise.all([
    searchLearners({
      organizationId: organization.id,
    }),
    await stripe.invoices.list({
      customer: stripeCustomer.id,
    }),
    await searchSeats({
      organizationId: organization.id,
    }),
  ]);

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

  const onboardingComplete =
    courses.length > 0 && learners.length > 0 && seats.length > 0;

  return (
    <main className="p-4 xl:gap-8 xl:p-6">
      {onboardingComplete ? (
        <div className="space-y-6">
          <WelcomeCard name={user.name} />
          <div className="grid gap-6 xl:grid-cols-3">
            {courses.map((course) => {
              return (
                <CourseCard
                  key={course.id}
                  id={course.id}
                  name={course.name}
                  imageUrl={course.imageUrl!}
                  description={course.description!}
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div className="container mx-auto mt-16 w-full">
          <h1 className="text-center text-2xl font-semibold">
            Getting started
          </h1>
          <p className="mt-2 text-center text-muted-foreground">
            Complete the following steps to kickstart your journey.
          </p>
          <div className="mx-auto mt-8 w-full max-w-2xl">
            <GetStarted
              taxId={stripeCustomer.tax_ids?.data[0]?.value || ""}
              billingAddress={stripeCustomer.address || null}
              learnerCount={learners.length || 0}
              invoicesCount={invoices.data.length || 0}
              seatCount={seats.length || 0}
            />
          </div>
        </div>
      )}
    </main>
  );
}
