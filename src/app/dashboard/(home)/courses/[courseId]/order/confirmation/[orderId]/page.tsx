import { CheckCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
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
import { requireActiveOrganization } from "@/lib/auth/rsc";
import { formatUnixDate } from "@/lib/helpers/date";
import { formatCurrencyFromCents } from "@/lib/helpers/string";

type Props = {
  params: Promise<{ courseId: string; orderId: string }>;
};

export default async function Page(props: Props) {
  await requireActiveOrganization("/dashboard/courses");

  const { courseId, orderId } = await props.params;

  const course = await getCourseById(courseId);

  if (!course || course.archived) {
    notFound();
  }

  const invoice = await getInvoiceById(`in_${orderId}`);

  if (!invoice) {
    notFound();
  }

  const order = toOrderConfirmation(invoice);
  const heading = order.inReview ? "Order received" : "Order confirmed";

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
            <BreadcrumbPage>{heading}</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div>
        <Card className="mx-auto max-w-4xl">
          <CardHeader className="text-center">
            <CheckCircle className="mx-auto mb-4 h-16 w-16 text-primary" />
            <CardTitle className="text-2xl font-bold">{heading}</CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <p className="text-center text-muted-foreground">
              {order.inReview
                ? "Thank you for your order. Our team reviews it now. You do not need to do anything."
                : "Thank you for your order. You can find the invoice in your billing history."}
            </p>
            <Separator />
            {order.number ? (
              <div className="flex items-center justify-between">
                <span className="font-semibold">Order number:</span>
                <span>{order.number}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between">
              <span className="font-semibold">Date:</span>
              <span>{formatUnixDate(order.createdAt)}</span>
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
          <CardFooter className="flex flex-col items-center gap-4">
            <Button asChild>
              <Link href="/dashboard/organization/billing-history">
                View billing history
              </Link>
            </Button>
            <p className="mx-auto max-w-xl text-center text-sm text-muted-foreground">
              {order.inReview
                ? "Once your order has been finalized, you will receive an email with the payment instructions. "
                : null}
              If you have any questions, please contact{" "}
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
