import { describe, expect, it } from "vitest";
import { steps as tourSteps } from "@/components/tour/steps";
import { config } from "@/config";
import { orderStepId } from "@/features/orders/components/step-id";

describe("orderStepId", () => {
  it("emits the fixed order-step<n> ids targeted by the ORDER onboarding tour on the demo course", () => {
    const orderTour = tourSteps.find((tour) => tour.tour === "ORDER");
    const selectors = new Set(orderTour?.steps.map((step) => step.selector));

    for (const step of [4, 5, 6, 7]) {
      const id = orderStepId(config.onboarding.courseId, step, "field");
      expect(id).toBe(`order-step${step}`);
      expect(selectors.has(`#${id}`)).toBe(true);
    }
  });

  it("emits distinct per-course, per-element DOM ids for non-demo courses", () => {
    const first = orderStepId("course_a", 6, "breakdown");
    const second = orderStepId("course_b", 6, "breakdown");
    const otherElement = orderStepId("course_a", 6, "submit");

    expect(first).not.toBe("order-step6");
    expect(first).not.toBe(second);
    expect(first).not.toBe(otherElement);
  });
});
