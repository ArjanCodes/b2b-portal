import Stripe from "stripe";
import { TaskCardWithTooltip } from "./task-card";

type Props = {
  taxId?: string;
  billingAddress?: Stripe.Address | null | undefined;
  learnerCount?: number;
  invoicesCount?: number;
  seatCount?: number;
};

export const GetStarted = (props: Props) => {
  const { taxId, billingAddress, learnerCount, invoicesCount, seatCount } =
    props;

  return (
    <div className="space-y-5">
      <TaskCardWithTooltip
        title="Add billing address"
        description="To get started, add your billing address."
        icon="MapPinned"
        href="/dashboard/organization/billing"
        completed={!!billingAddress}
      />

      <TaskCardWithTooltip
        title="Add tax or VAT ID"
        description="To get started, add your tax or VAT ID."
        icon="CreditCard"
        href="/dashboard/organization/billing"
        completed={!!taxId}
      />

      <TaskCardWithTooltip
        title="Order first course"
        description="To get started, order your first course."
        icon="BookOpenText"
        href="/dashboard/courses"
        completed={!!invoicesCount}
        disabled={!taxId || !billingAddress}
        disabledTooltip="Please add your tax or VAT ID and billing address first."
      />

      <TaskCardWithTooltip
        title="Create first learner"
        description="To get started, create your first learner."
        icon="GraduationCap"
        href="/dashboard/courses"
        completed={!!learnerCount}
        disabled={!invoicesCount}
        disabledTooltip="Please order your first course first."
      />

      <TaskCardWithTooltip
        title="Assign first seat"
        description="To get started, assign your first seat."
        icon="Armchair"
        href="/dashboard/courses"
        completed={!!seatCount}
        disabled={!invoicesCount}
        disabledTooltip="Please order your first course first."
      />
    </div>
  );
};
