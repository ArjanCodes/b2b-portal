import { config } from "@/config";

export const orderStepId = (courseId: string, step: number, element: string) =>
  courseId === config.onboarding.courseId
    ? `order-step${step}`
    : `purchase_${courseId}_${element}`;
