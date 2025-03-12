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
import { notFound, redirect } from "next/navigation";
import { CreateOrder } from "./create";
import { StripeProvider } from "./stripe-provider";

type Props = {
  params: { courseId: string };
};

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

      <StripeProvider productId={course.stripeProductId}>
        {({ customer, stripeProduct }) => (
          <CreateOrder stripeProduct={stripeProduct} customer={customer} />
        )}
      </StripeProvider>
    </main>
  );
}
