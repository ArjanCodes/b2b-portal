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
import { getOrganizationById } from "@/lib/crud/organizations";
import stripe from "@/lib/stripe";
import { notFound, redirect } from "next/navigation";
import { Stripe } from "stripe";
import { CreateOrder } from "./create";

type Props = {
  params: { courseId: string };
};

async function getStripeData(productId: string) {
  const { user } = await validateBrowserSession();

  if (!user) {
    return null;
  }

  const organization = await getOrganizationById(user?.organizationId || "");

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

  return {
    customer: JSON.parse(JSON.stringify(customer)),
    product: JSON.parse(JSON.stringify(product)),
  };
}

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
            <BreadcrumbPage>{course ? course.name : "Course"}</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <CreateOrder
        product={stripeData.product}
        customer={stripeData.customer}
      />
    </main>
  );
}
