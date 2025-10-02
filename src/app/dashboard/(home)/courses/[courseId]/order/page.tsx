import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { validateBrowserSession } from "@/lib/auth/session";
import { getCourseById } from "@/lib/crud/courses";
import { loadMarkdownFile } from "@/lib/markdown";
import stripe from "@/lib/stripe";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { Stripe } from "stripe";
import { CreateOrder } from "./create";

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

  if (!organization.active) redirect("/dashboard/courses");

  const {
    params: { courseId },
  } = props;

  const course = await getCourseById(courseId);

  if (!course) {
    notFound();
  }

  const stripeData = await getStripeData(course.stripeProductId);

  if (!stripeData?.customer || !stripeData?.product) {
    notFound();
  }

  const markdownDescription = await loadMarkdownFile(course.slug);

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
      <CreateOrder
        course={course}
        customer={stripeData.customer}
        organizationDiscountPercentage={organization.discountPercentage}
        markdownDescription={markdownDescription}
      />
    </main>
  );
}
