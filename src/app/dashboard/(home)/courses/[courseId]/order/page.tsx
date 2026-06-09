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
import { config } from "@/config";
import { loadCourseContent } from "@/features/courses/content";
import { getCourseById } from "@/features/courses/db";
import { CourseInfo } from "@/features/orders/components/course-info";
import { CreateOrderForm } from "@/features/orders/components/create";
import { OrderHydration } from "@/features/orders/components/order-hydration";
import { OrganizationDetails } from "@/features/orders/components/organization-details";
import { PriceBreakdown } from "@/features/orders/components/price-breakdown";
import { SubmitButton } from "@/features/orders/components/submit";
import { getOrderStripeData } from "@/features/orders/stripe";
import { validateBrowserSession } from "@/lib/auth/session";

type Props = {
  params: Promise<{ courseId: string }>;
};

export default async function Page(props: Props) {
  const { user, organization, session } = await validateBrowserSession();

  if (!user || !session) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  if (!organization.active) redirect("/dashboard/");

  if (!organization.stripeCustomerId)
    redirect("/dashboard/organization/billing");

  const { courseId } = await props.params;

  const course = await getCourseById(courseId);

  if (!course || course.archived) {
    notFound();
  }

  const stripeData = await getOrderStripeData(
    organization.stripeCustomerId,
    course.stripeProductId,
  );

  if (!stripeData?.customer || !stripeData?.product) {
    notFound();
  }

  const markdownDescription = await loadCourseContent(course.slug);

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
      <OrderHydration
        key={course.stripeProductId}
        stripeProductId={course.stripeProductId}
        unitPrice={
          course.prices.find((p) => p.currency === config.stripe.baseCurrency)
            ?.amount
        }
        country={stripeData.customer.address?.country ?? undefined}
        organizationDiscount={organization.discountPercentage || 0}
      >
        <Card className="overflow-hidden">
          <CardHeader />
          <CardContent>
            <CourseInfo
              name={course.name}
              description={course.description || ""}
              imageUrl={course.imageUrl}
              markdownDescription={markdownDescription}
            />
            <CreateOrderForm
              stripeProductId={course.stripeProductId}
              customerId={organization.stripeCustomerId}
            />
            <PriceBreakdown productName={course.name} />
            <div className="mt-8">
              <OrganizationDetails
                name={stripeData.customer.name}
                email={stripeData.customer.email}
                address={stripeData.customer.address}
                taxId={stripeData.customer.tax_ids?.data[0]?.value}
              />
            </div>
          </CardContent>
          <CardFooter>
            <SubmitButton />
          </CardFooter>
        </Card>
      </OrderHydration>
    </main>
  );
}
