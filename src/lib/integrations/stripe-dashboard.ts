type DashboardResource = "invoices" | "customers" | "quotes";

export function stripeDashboardUrl(resource: DashboardResource, id: string) {
  return `https://dashboard.stripe.com/${process.env.STRIPE_ACCOUNT_ID}/${resource}/${id}`;
}
