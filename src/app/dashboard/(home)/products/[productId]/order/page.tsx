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
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { validateLuciaSession } from "@/lib/auth";
import { getProductById } from "@/lib/crud/products";
import { notFound, redirect } from "next/navigation";
import { OrderForm } from "./form";
import { OrderOverview } from "./overview";

type Props = {
  params: { productId: string };
};

export default async function Page(props: Props) {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const {
    params: { productId },
  } = props;

  const product = await getProductById(productId);

  if (!product) {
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
            <BreadcrumbItem>Products</BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbPage>
              {product ? product.name : "Product"}
            </BreadcrumbPage>
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Order Form</CardTitle>
              <CardDescription>
                Fill out the form to place an order for {product.name}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OrderForm
                name={product.name}
                stripeProductId={product.stripeProductId}
              />
            </CardContent>
          </Card>
        </div>
        <div>
          <OrderOverview
            stripeProductId={product.stripeProductId}
            quantity={5}
          />
        </div>
      </div>
    </main>
  );
}
