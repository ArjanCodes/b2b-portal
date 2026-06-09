import { CheckCircle } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import type Stripe from "stripe";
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
import { getCourseById } from "@/features/courses/db";
import { toOrderConfirmation } from "@/features/orders/core";
import { getInvoiceById } from "@/features/orders/stripe";
import { validateBrowserSession } from "@/lib/auth/session";
import { formatUnixDateLong } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

type Props = {
  params: Promise<{ courseId: string; orderId: string }>;
};

export default async function Page(props: Props) {
  const { user, organization, session } = await validateBrowserSession();

  if (!user || !session) {
    redirect("/auth/login");
  }

  if (!user.emailVerified && !session.impersonatedBy)
    redirect("/auth/email-verification");

  if (!organization.active) redirect("/dashboard/courses");

  const { courseId, orderId } = await props.params;

  const course = await getCourseById(courseId);

  if (!course || course.archived) {
    notFound();
  }

  let invoice: Stripe.Invoice | null = null;

  try {
    invoice = await getInvoiceById(`in_${orderId}`);

    if (!invoice) {
      notFound();
    }
  } catch (error) {
    notFound();
  }

  const order = toOrderConfirmation(invoice);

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
              <span>{order.number}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Date:</span>
              <span>{formatUnixDateLong(order.createdAt)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Status:</span>
              <Badge variant="outline">{order.statusLabel}</Badge>
            </div>
            <Separator />
            <div>
              <h3 className="mb-2 font-semibold">Items:</h3>
              <ul className="space-y-2">
                {order.lineItems.map((item) => (
                  <li
                    key={`${item.description}-${item.amount}`}
                    className="flex justify-between"
                  >
                    <span>
                      {item.description} x {item.quantity}
                    </span>
                    <span>
                      {formatCurrencyFromCents(item.amount, order.currency)}
                    </span>
                  </li>
                ))}
                {order.discounts.map((discount) => (
                  <li
                    key={`discount-${discount.amount}`}
                    className="flex justify-between"
                  >
                    <span>Discount</span>
                    <span>
                      -{" "}
                      {formatCurrencyFromCents(discount.amount, order.currency)}
                    </span>
                  </li>
                ))}
                {order.tax ? (
                  <li className="flex justify-between">
                    <span>Tax</span>
                    <span>
                      {formatCurrencyFromCents(order.tax, order.currency)}
                    </span>
                  </li>
                ) : null}
              </ul>
            </div>
            <Separator />
            <div className="flex items-center justify-between font-bold">
              <span>Total:</span>
              <span>
                {formatCurrencyFromCents(order.total, order.currency)}
              </span>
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
