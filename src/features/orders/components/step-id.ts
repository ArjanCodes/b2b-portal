import { config } from "@/config";

/**
 * The onboarding tour targets fixed `order-step<n>` ids on its demo course
 * (see src/components/tour/steps.tsx). Every other course gets an id that is
 * unique per element, so the page never renders duplicate DOM ids.
 */
export const orderStepId = (courseId: string, step: number, element: string) =>
  courseId === config.onboarding.courseId
    ? `order-step${step}`
    : `purchase_${courseId}_${element}`;
