import { validateBrowserSession } from "@/lib/auth/session";
import { getOrganizationById } from "@/lib/crud/organizations";
import stripe from "@/lib/stripe";
import React from "react";
import Stripe from "stripe";

type Props = {
  productId: string;
  children: (props: {
    customer: Stripe.Customer;
    stripeProduct: Stripe.Product;
  }) => React.ReactNode;
};

export const StripeProvider = async (props: Props) => {
  const { children } = props;

  if (!children) return null;

  const { user } = await validateBrowserSession();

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

  const stripeProduct = await stripe.products.retrieve(props.productId, {
    expand: ["default_price"],
  });

  if (!stripeProduct) {
    return null;
  }

  return (
    <>
      {children({
        // This is a workaround to avoid passing the Stripe object that is not serializable
        customer: JSON.parse(JSON.stringify(customer)),
        stripeProduct: JSON.parse(JSON.stringify(stripeProduct)),
      })}
    </>
  );
};
