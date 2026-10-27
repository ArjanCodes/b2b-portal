import { Currency } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { loadCourseContent } from "@/features/courses/content";
import { isOrderableIn, priceInCurrency } from "@/features/courses/core";
import { getCourseById } from "@/features/courses/db";
import { CourseInfo } from "@/features/orders/components/course-info";
import { CreateOrderForm } from "@/features/orders/components/create";
import { CurrencySwitcher } from "@/features/orders/components/currency-switcher";
import { OrderFormProvider } from "@/features/orders/components/order-form-provider";
import { OrganizationDetails } from "@/features/orders/components/organization-details";
import { PriceBreakdown } from "@/features/orders/components/price-breakdown";
import { SubmitButton } from "@/features/orders/components/submit";
import { getOrderCustomer } from "@/features/orders/stripe";
import { RequestQuoteButton } from "@/features/quotes/components/request-quote-button";
import { parseDurationDays } from "@/features/seats/term";
import { requireActiveOrganization } from "@/lib/auth/rsc";

type Props = {
  params: Promise<{ courseId: string }>;
};

export default async function Page(props: Props) {
  const { organization } = await requireActiveOrganization();

  if (!organization.stripeCustomerId)
    redirect("/dashboard/organization/billing");

  const { courseId } = await props.params;

  const course = await getCourseById(courseId);

  if (!course || course.archived) {
    notFound();
  }

  const customer = await getOrderCustomer(organization.stripeCustomerId);

  if (!customer) {
    notFound();
  }

  const price = priceInCurrency(course, organization.currency);

  if (!price) {
    notFound();
  }

  const availableCurrencies = Object.values(Currency).filter((currency) =>
    isOrderableIn(course, currency),
  );

  const markdownDescription = await loadCourseContent(course.slug);

  const durationDays = parseDurationDays(course.metadata);

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard/courses">Courses</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>{course ? course.name : "Course"}</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>{"Order details"}</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <OrderFormProvider
        key={course.stripeProductId}
        stripeProductId={course.stripeProductId}
        unitPriceCents={price.amount}
        currency={price.currency}
        country={customer.address?.country ?? null}
        orgDiscountPct={organization.discountPercentage || 0}
      >
        <Card className="overflow-hidden">
          <CardHeader />
          <CardContent>
            <CourseInfo
              name={course.name}
              description={course.description || ""}
              imageUrl={course.imageUrl}
              markdownDescription={markdownDescription}
              durationDays={durationDays}
            />
            <CreateOrderForm />
            {availableCurrencies.length > 1 ? (
              <CurrencySwitcher
                currency={price.currency}
                available={availableCurrencies}
              />
            ) : null}
            <PriceBreakdown productName={course.name} />
            <div className="mt-8">
              <OrganizationDetails
                name={customer.name}
                email={customer.email}
                address={customer.address}
                taxId={customer.tax_ids?.data[0]?.value}
              />
            </div>
          </CardContent>
          <CardFooter>
            <RequestQuoteButton />
            <SubmitButton />
          </CardFooter>
        </Card>
      </OrderFormProvider>
    </main>
  );
}
