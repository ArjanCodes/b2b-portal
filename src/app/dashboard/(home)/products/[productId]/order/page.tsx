import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { validateLuciaSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import { getProductById } from "@/lib/crud/products";
import { notFound, redirect } from "next/navigation";
import { CreateOrder } from "./create";
import { StripeProvider } from "./stripe-provider";

type Props = {
  params: { productId: string };
};

export default async function Page(props: Props) {
  const { user } = await validateLuciaSession();

  if (!user) {
    redirect("/auth/login");
  }

  if (!user.emailVerified) redirect("/auth/email-verification");

  const organization = await getOrganizationById(user.organizationId);

  if (!organization) {
    notFound();
  }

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

      <StripeProvider productId={product.stripeProductId}>
        {({ customer, product }) => (
          <CreateOrder product={product} customer={customer} />
        )}
      </StripeProvider>
    </main>
  );
}
