import type { OnboardingTour, Organization } from "@prisma/client";
import { isActiveOrg } from "@/lib/auth/policy";
import { TaskCard } from "./task-card";

type Props = {
  courseCount: number;
  learnerCount: number;
  seatCount: number;
  completedOnboardingTours: OnboardingTour[];
  organization: Organization;
};

export const GetStarted = (props: Props) => {
  const {
    completedOnboardingTours,
    courseCount,
    seatCount,
    learnerCount,
    organization,
  } = props;

  return (
    <div className="space-y-5">
      {completedOnboardingTours.includes("BILLING") ? null : (
        <TaskCard
          title="Verify billing details"
          description={`We need your billing details to process your orders. 
        Please verify that your billing details are correct.`}
          icon="credit-card"
          href="/dashboard/organization/billing"
          completed={completedOnboardingTours.includes("BILLING")}
        />
      )}

      {completedOnboardingTours.includes("ORDER") || courseCount ? null : (
        <TaskCard
          title="Order first course"
          description="To get started, order your first course. Your account needs to be approved before you can order a course."
          icon="book-open-text"
          href="/dashboard/courses"
          disabled={
            !completedOnboardingTours.includes("BILLING") ||
            !isActiveOrg(organization)
          }
          disabledMessage={
            isActiveOrg(organization)
              ? "Please verify your billing details first."
              : "Your organization is currently in review."
          }
        />
      )}

      {completedOnboardingTours.includes("LEARNER") || learnerCount ? null : (
        <TaskCard
          title="Create first learner"
          description="Add the people who will take your courses. You can do this while your account is in review."
          icon="graduation-cap"
          href="/dashboard/learners"
        />
      )}

      {completedOnboardingTours.includes("SEAT") || seatCount ? null : (
        <TaskCard
          title="Assign first seat"
          description="To get started, assign your first seat. Your account needs to be approved before you can assign a seat."
          icon="armchair"
          href="/dashboard/courses"
          disabled={
            !completedOnboardingTours.includes("LEARNER") ||
            !courseCount ||
            !isActiveOrg(organization)
          }
          disabledMessage={
            isActiveOrg(organization)
              ? "Please order a course and create a learner first."
              : "Your organization is currently in review."
          }
        />
      )}
    </div>
  );
};
