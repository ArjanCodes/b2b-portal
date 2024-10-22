import { validateLuciaSession } from "@/lib/auth";
import { getOrganizationById } from "@/lib/crud/organizations";
import stripe from "@/lib/stripe";
import React from "react";
import Stripe from "stripe";

type Props = {
  productId: string;
  children: (props: {
    customer: Stripe.Customer;
    product: Stripe.Product;
  }) => React.ReactNode;
};

export const StripeProvider = async (props: Props) => {
  const { children } = props;

  if (!children) return null;

  const { user } = await validateLuciaSession();

  const organization = await getOrganizationById(user?.organizationId || "");

  if (!organization) {
    return null;
  }

  const customer = (await stripe.customers.retrieve(
    organization.stripeCustomerId!,
  )) as Stripe.Customer;

  if (!customer) {
    return null;
  }

  const product = await stripe.products.retrieve(props.productId, {
    expand: ["default_price"],
  });

  if (!product) {
    return null;
  }

  return (
    <>
      {children({
        // This is a workaround to avoid passing the Stripe object that is not serializable
        customer: JSON.parse(JSON.stringify(customer)),
        product: JSON.parse(JSON.stringify(product)),
      })}
    </>
  );
};
