import type Stripe from "stripe";
import { getCountry } from "@/config/countries";

type Props = {
  name: string | null | undefined;
  email: string | null | undefined;
  address: Stripe.Address | null | undefined;
  taxId: string | null | undefined;
};

export const OrganizationDetails = (props: Props) => {
  const { name, email, address, taxId } = props;

  return (
    <div className="grid gap-4 text-sm">
      <div className="grid gap-3">
        <div className="grid gap-0.5 not-italic text-muted-foreground">
          <div className="text-base font-semibold text-foreground">
            Organization details
          </div>
          <span>{name || email}</span>
          {taxId ? <span>{taxId}</span> : null}
        </div>
        <address className="grid gap-0.5 not-italic text-muted-foreground">
          <div className="text-base font-semibold text-foreground">
            Billing address
          </div>
          <span>{address?.line1}</span>
          <span>{address?.line2}</span>
          <span>
            {address?.city}, {address?.state} {address?.postal_code}
          </span>
          <span>
            {address?.country
              ? (getCountry(address.country)?.name ?? address.country)
              : null}
          </span>
        </address>
      </div>
    </div>
  );
};
