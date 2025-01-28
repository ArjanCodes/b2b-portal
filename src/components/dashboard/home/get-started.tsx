"use client";

import { OnboardingTour } from "@prisma/client";
import { TaskCardWithTooltip } from "./task-card";

type Props = {
  completedOnboardingTours: OnboardingTour[];
};

export const GetStarted = (props: Props) => {
  const { completedOnboardingTours } = props;

  return (
    <div className="space-y-5">
      <TaskCardWithTooltip
        title="Verify billing details"
        description="We need your billing details to process your orders. Please verify your billing details and update your billing address and tax id."
        icon="CreditCard"
        href="/dashboard/organization/billing"
        completed={completedOnboardingTours.includes("BILLING")}
        tourName={OnboardingTour.BILLING}
      />

      <TaskCardWithTooltip
        title="Order first course"
        description="To get started, order your first course."
        icon="BookOpenText"
        href="/dashboard/courses"
        completed={completedOnboardingTours.includes("ORDER")}
        disabled={!completedOnboardingTours.includes("BILLING")}
        disabledTooltip="Please add your tax or VAT ID and billing address first."
        tourName={OnboardingTour.ORDER}
      />

      <TaskCardWithTooltip
        title="Create first learner"
        description="To get started, create your first learner."
        icon="GraduationCap"
        href="/dashboard/learners"
        completed={completedOnboardingTours.includes("LEARNER")}
        disabled={!completedOnboardingTours.includes("ORDER")}
        disabledTooltip="Please order your first course first."
        tourName={OnboardingTour.LEARNER}
      />

      <TaskCardWithTooltip
        title="Assign first seat"
        description="To get started, assign your first seat."
        icon="Armchair"
        href="/dashboard/courses"
        completed={completedOnboardingTours.includes("SEAT")}
        disabled={!completedOnboardingTours.includes("LEARNER")}
        disabledTooltip="Please order your first course first."
        tourName={OnboardingTour.SEAT}
      />
    </div>
  );
};
