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
import stripe from "@/lib/stripe";
import { notFound, redirect } from "next/navigation";
import Stripe from "stripe";
import { CreateOrder } from "./create";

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

  const stripeCustomer = (await stripe.customers.retrieve(
    organization.stripeCustomerId!,
  )) as Stripe.Customer;

  if (!stripeCustomer) {
    notFound();
  }

  const {
    params: { productId },
  } = props;

  const product = await getProductById(productId);

  if (!product) {
    notFound();
  }

  const stripeProduct = await stripe.products.retrieve(
    product.stripeProductId,
    {
      expand: ["default_price"],
    },
  );

  if (!stripeProduct) {
    notFound();
  }

  const price = stripeProduct.default_price as Stripe.Price;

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

      <CreateOrder
        stripeProductId={product.stripeProductId}
        price={price.unit_amount || 0}
        productName={product.name}
      >
        <span>{stripeCustomer.name || stripeCustomer.email}</span>
        <span>{stripeCustomer.address?.line1}</span>
        <span>{stripeCustomer.address?.line2}</span>
        <span>
          {stripeCustomer.address?.city}, {stripeCustomer.address?.state}{" "}
          {stripeCustomer.address?.postal_code}
        </span>
        <span>{stripeCustomer.address?.country}</span>
      </CreateOrder>
    </main>
  );
}
