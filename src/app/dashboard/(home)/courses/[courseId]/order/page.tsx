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
import { validateBrowserSession } from "@/lib/auth/session";
import { getCourseById } from "@/features/courses/db";
import { loadCourseContent } from "@/features/courses/content";
import stripe from "@/lib/integrations/stripe";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { Stripe } from "stripe";
import { CourseInfo } from "@/features/orders/components/course-info";
import { CreateOrderForm } from "@/features/orders/components/create";
import { OrderHydration } from "@/features/orders/components/order-hydration";
import { OrganizationDetails } from "@/features/orders/components/organization-details";
import { PriceBreakdown } from "@/features/orders/components/price-breakdown";
import { SubmitButton } from "@/features/orders/components/submit";

type Props = {
  params: { courseId: string };
};

const getStripeData = cache(async (productId: string) => {
  const { organization } = await validateBrowserSession();

  if (!organization) {
    return null;
  }

  const customer = (await stripe.customers.retrieve(
    organization.stripeCustomerId!,
    {
      expand: ["tax_ids"],
    },
  )) as Stripe.Customer;

  if (!customer) {
    return null;
  }

  const product = await stripe.products.retrieve(productId, {
    expand: ["default_price"],
  });

  if (!product) {
    return null;
  }

  // Sanitize since only plain objects can be serialized
  return {
    customer: JSON.parse(JSON.stringify(customer)),
    product: JSON.parse(JSON.stringify(product)),
  };
});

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

  const {
    params: { courseId },
  } = props;

  const course = await getCourseById(courseId);

  if (!course || course.archived) {
    notFound();
  }

  const stripeData = await getStripeData(course.stripeProductId);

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
        country={stripeData.customer.address?.country}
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
