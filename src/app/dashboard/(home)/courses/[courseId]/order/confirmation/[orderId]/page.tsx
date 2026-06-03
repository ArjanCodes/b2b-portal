import { Badge } from "@/components/ui/badge";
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
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { config } from "@/config";
import { validateBrowserSession } from "@/lib/auth/session";
import { getCourseById } from "@/features/courses/db";
import stripe from "@/lib/integrations/stripe";
import { CheckCircle } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import Stripe from "stripe";

function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
  }).format(amount / 100);
}

function formatDate(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

type Props = {
  params: { courseId: string; orderId: string };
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
    params: { courseId, orderId },
  } = props;

  const course = await getCourseById(courseId);

  if (!course || course.archived) {
    notFound();
  }

  let invoice: Stripe.Invoice | null = null;

  try {
    invoice = await stripe.invoices.retrieve(`in_${orderId}`, {
      expand: ["lines.data"],
    });

    if (!invoice) {
      notFound();
    }
  } catch (error) {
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
            <BreadcrumbItem>{course ? course.name : "Course"}</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Order Confirmed</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div>
        <Card className="mx-auto max-w-4xl">
          <CardHeader className="text-center">
            <CheckCircle className="mx-auto mb-4 h-16 w-16 text-primary" />
            <CardTitle className="text-2xl font-bold">
              Order Confirmed
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <p className="text-center text-muted-foreground">
              Thank you for your order. Your order has been confirmed. Our team
              will reach out to you after reviewing your order.
            </p>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="font-semibold">Order number:</span>
              <span>{invoice.number}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Date:</span>
              <span>{formatDate(invoice.created)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Status:</span>
              <Badge variant="outline">
                {invoice.status === "open" || invoice.status === "draft"
                  ? "in review"
                  : invoice.status}
              </Badge>
            </div>
            <Separator />
            <div>
              <h3 className="mb-2 font-semibold">Items:</h3>
              <ul className="space-y-2">
                {invoice.lines.data.map((item, index) => (
                  <li key={index} className="flex justify-between">
                    <span>
                      {item.description} x {item.quantity}
                    </span>
                    <span>
                      {formatCurrency(
                        Number(item?.unit_amount_excluding_tax!) *
                          item.quantity!,
                        item.currency,
                      )}
                    </span>
                  </li>
                ))}
                {invoice.total_discount_amounts?.map((discount, index) => (
                  <li key={index} className="flex justify-between">
                    <span>Discount</span>
                    <span>
                      - {formatCurrency(discount.amount, invoice.currency)}
                    </span>
                  </li>
                ))}
                {invoice.tax ? (
                  <li className="flex justify-between">
                    <span>Tax</span>
                    <span>{formatCurrency(invoice.tax, invoice.currency)}</span>
                  </li>
                ) : null}
              </ul>
            </div>
            <Separator />
            <div className="flex items-center justify-between font-bold">
              <span>Total:</span>
              <span>{formatCurrency(invoice.total, invoice.currency)}</span>
            </div>
          </CardContent>
          <CardFooter className="flex justify-center">
            <p className="mx-auto max-w-xl text-center text-sm text-muted-foreground">
              Once your order has been finalized, you will receive an email with
              the payment instructions. If you have any questions, please
              contact{" "}
              <a
                href={`mailto:${config.email.support}`}
                className="text-primary"
              >
                {config.email.support}
              </a>
            </p>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
