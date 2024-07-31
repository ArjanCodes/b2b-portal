import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { validateLuciaSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Products } from "./products";
import { ProductsFilter } from "./products-filter";

const Page = async ({
  searchParams,
}: {
  searchParams?: {
    filterOwned?: boolean;
  };
}) => {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const filterOwned = searchParams?.filterOwned;

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Products</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold md:text-2xl">Products</h1>
        <p className="text-sm text-muted-foreground md:text-base">
          In this page you can see all the products we offer. You can filter the
          list to show only the products you own.
        </p>
      </div>
      <ProductsFilter />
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
        <Products filterOwned={filterOwned} />
      </Suspense>
    </main>
  );
};

export default Page;
