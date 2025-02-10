import { Course, Learner, OnboardingTour, Seat } from "@prisma/client";
import { TaskCard } from "./task-card";

type Props = {
  courses: Course[];
  learners: Learner[];
  seats: Seat[];
  completedOnboardingTours: OnboardingTour[];
};

export const GetStarted = (props: Props) => {
  const { completedOnboardingTours, courses, seats, learners } = props;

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
          description="To get started, order your first course."
          icon="book-open-text"
          href="/dashboard/courses"
          disabled={!completedOnboardingTours.includes("BILLING")}
          disabledMessage="Please verify your billing details first."
        />
      )}

      {completedOnboardingTours.includes("LEARNER") ||
      learners.length ? null : (
        <TaskCard
          title="Create first learner"
          description="To get started, create your first learner."
          icon="graduation-cap"
          href="/dashboard/learners"
          disabled={!completedOnboardingTours.includes("ORDER")}
          disabledMessage="Please order a course first."
        />
      )}

      {completedOnboardingTours.includes("SEAT") || seats.length ? null : (
        <TaskCard
          title="Assign first seat"
          description="To get started, assign your first seat."
          icon="armchair"
          href="/dashboard/courses"
          disabled={
            !completedOnboardingTours.includes("LEARNER") || !courses.length
          }
          disabledMessage="Please order a course and create a learner first."
        />
      )}
    </div>
  );
};
