import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { CoursesFilter } from "@/features/courses/components/courses-filter";
import { CoursesList } from "@/features/courses/components/courses-list";
import { Onboarding } from "@/features/courses/components/onboarding";
import { shouldShowTour } from "@/features/onboarding/core";
import { searchSeats } from "@/features/seats/db";
import { validateBrowserSession } from "@/lib/auth/session";

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{
    filterOwned?: boolean;
  }>;
}) {
  const { user, organization, session } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  const filterOwned = (await searchParams)?.filterOwned;

  if (!organization) {
    redirect("/auth/login");
  }

  const seats = await searchSeats({ organizationId: user.organizationId });

  const showOnboarding =
    shouldShowTour(user, session, "ORDER") &&
    !seats.length &&
    organization.active;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Courses</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex flex-col gap-2" id="order-step1">
        <h1 className="text-lg font-semibold md:text-2xl">Courses</h1>
        <p className="text-sm text-muted-foreground md:text-base">
          In this page you can see all the courses we offer. You can filter the
          list to show only the courses you own.
        </p>
      </div>
      {seats.length ? <CoursesFilter /> : null}
      <Suspense
        key={filterOwned ? "filterOwned" : "showAll"}
        fallback={
          <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
            {["s1", "s2", "s3", "s4", "s5", "s6"].map((key) => (
              <Skeleton className="h-[450px] w-full rounded-xl" key={key} />
            ))}
          </div>
        }
      >
        <CoursesList filterOwned={filterOwned} />
      </Suspense>
      {showOnboarding ? <Onboarding /> : null}
    </main>
  );
}
