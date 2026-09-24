import type {
  Course,
  Learner,
  OnboardingTour,
  Organization,
  Seat,
} from "@prisma/client";
import { isActiveOrg } from "@/lib/auth/policy";
import { TaskCard } from "./task-card";

type Props = {
  courses: Course[];
  learners: Learner[];
  seats: Seat[];
  completedOnboardingTours: OnboardingTour[];
  organization: Organization;
};

export const GetStarted = (props: Props) => {
  const { completedOnboardingTours, courses, seats, learners, organization } =
    props;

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

      {completedOnboardingTours.includes("ORDER") || courses.length ? null : (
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

      {completedOnboardingTours.includes("LEARNER") ||
      learners.length ? null : (
        <TaskCard
          title="Create first learner"
          description="To get started, create your first learner. Your account needs to be approved before you can create a learner."
          icon="graduation-cap"
          href="/dashboard/learners"
          disabled={
            !completedOnboardingTours.includes("ORDER") ||
            !isActiveOrg(organization)
          }
          disabledMessage={
            isActiveOrg(organization)
              ? "Please order a course first."
              : "Your organization is currently in review."
          }
        />
      )}

      {completedOnboardingTours.includes("SEAT") || seats.length ? null : (
        <TaskCard
          title="Assign first seat"
          description="To get started, assign your first seat. Your account needs to be approved before you can assign a seat."
          icon="armchair"
          href="/dashboard/courses"
          disabled={
            !completedOnboardingTours.includes("LEARNER") ||
            !courses.length ||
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
