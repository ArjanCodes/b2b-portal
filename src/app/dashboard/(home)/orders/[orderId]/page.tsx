import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { validateLuciaSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import stripe from "@/lib/stripe";
import {
  Banknote,
  Calendar,
  CreditCard,
  DownloadIcon,
  FileText,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

type Props = {
  params: { orderId: string };
};

const Page = async (props: Props) => {
  const {
    params: { orderId },
  } = props;

  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    notFound();
  }

  const invoice = await stripe.invoices.retrieve(orderId);

  if (invoice.customer !== organization.stripeCustomerId) {
    notFound();
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: invoice.currency.toUpperCase(),
    }).format(amount / 100);
  };

  const invoiceTotal = (invoice.lines || []).data.reduce((acc, item) => {
    acc +=
      item.amount -
      (item.discount_amounts?.[0]?.amount || 0) +
      (item.tax_amounts?.[0]?.amount || 0);
    return acc;
  }, 0);

  return (
    <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
      <div>
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="/dashboard">Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>Orders</BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="grid gap-4">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Invoice Number
              </CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{invoice.number}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Order Date</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {new Date(invoice.created * 1000).toLocaleDateString()}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Order Total</CardTitle>
              <Banknote className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: invoice.currency.toUpperCase(),
                }).format(invoice.total / 100)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                Payment Status
              </CardTitle>
              <CreditCard className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold capitalize">
                {invoice.status}
              </div>
            </CardContent>
          </Card>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Order Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Customer
                  </h3>
                  <p className="text-sm">{invoice.customer_name || "N/A"}</p>
                </div>
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Email
                  </h3>
                  <p className="text-sm">{invoice.customer_email || "N/A"}</p>
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-medium text-muted-foreground">
                  Order Items
                </h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Quantity</TableHead>
                      <TableHead className="text-right">Unit Price</TableHead>
                      <TableHead className="text-right">Discount</TableHead>
                      <TableHead className="text-right">Tax</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoice.lines.data.map((item) => {
                      const unitPrice =
                        Number(item.unit_amount_excluding_tax) || 0;
                      const discount = item.discount_amounts?.[0]?.amount || 0;
                      const tax = item.tax_amounts?.[0]?.amount || 0;

                      return (
                        <TableRow key={item.id}>
                          <TableCell className="py-4">
                            {item.description}
                          </TableCell>
                          <TableCell className="text-right">
                            {item.quantity}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(unitPrice)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(discount)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(tax)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatCurrency(item.amount - discount + tax)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                  <TableFooter>
                    <TableRow className="">
                      <TableCell colSpan={5}>Total</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(invoiceTotal)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            </div>
          </CardContent>
        </Card>
        <div className="flex items-center gap-2">
          <Button asChild>
            <Link href={invoice.hosted_invoice_url || ""} target="_blank">
              <FileText className="mr-2 size-4" />
              View Invoice
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={invoice.invoice_pdf || ""} target="_blank">
              <DownloadIcon className="mr-2 size-4" />
              Download Invoice
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
};

export default Page;
