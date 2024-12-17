import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import { getOrganizationById } from "@/lib/crud/organizations";
import { searchSeats } from "@/lib/crud/seats";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CoursesFilter } from "./filter";
import { CoursesList } from "./list";

export default async function Page({
  searchParams,
}: {
  searchParams?: {
    filterOwned?: boolean;
  };
}) {
  if (!config.featureFlags.orderingEnabled) {
    notFound();
  }
  const { user } = await validateBrowserSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const filterOwned = searchParams?.filterOwned;

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    redirect("/auth/login");
  }

  const seats = await searchSeats({ organizationId: user.organizationId });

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
      <div className="flex flex-col gap-2">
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
          <div className="grid gap-4 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton className="h-[450px] w-full rounded-xl" key={index} />
            ))}
          </div>
        }
      >
        <CoursesList filterOwned={filterOwned} />
      </Suspense>
    </main>
  );
}
