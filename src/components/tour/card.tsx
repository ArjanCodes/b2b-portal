"use client";

import { XIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import type React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { completeOnboardingAction } from "@/features/onboarding/actions";
import { useTour } from "./TourContext";
import type { Side } from "./types";

const TourCard: React.FC = () => {
  const {
    state: { currentTour, currentStep, totalSteps, currentStepData },
    actions: { closeTour, nextStep, prevStep },
  } = useTour();

  const { executeAsync } = useAction(completeOnboardingAction);

  const handleFinish = async () => {
    closeTour();
    if (currentTour) {
      await executeAsync({ tourName: currentTour });
    }
  };

  if (!currentStepData) {
    return null;
  }

  return (
    <Card className="w-96 max-w-[calc(100vw-2rem)] rounded-3xl border-0">
      <CardHeader>
        <div className="flex w-full items-start justify-between">
          <div>
            <CardTitle className="mb-2 text-lg">
              {currentStepData.icon} {currentStepData.title}
            </CardTitle>
            <CardDescription>
              {currentStep + 1} of {totalSteps}
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close tour"
            onClick={handleFinish}
          >
            <XIcon size={16} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>{currentStepData.content}</CardContent>
      <CardFooter>
        <div className="flex w-full justify-between">
          {currentStep !== 0 && <Button onClick={prevStep}>Previous</Button>}
          {currentStep + 1 !== totalSteps && (
            <Button onClick={nextStep} className="ml-auto">
              Next
            </Button>
          )}
          {currentStep + 1 === totalSteps && (
            <Button onClick={handleFinish} className="ml-auto">
              🎉 Finish!
            </Button>
          )}
        </div>
      </CardFooter>
      <span className="text-card">
        <CardArrow side={currentStepData.side} />
      </span>
    </Card>
  );
};

const CardArrow: React.FC<{ side?: Side }> = ({ side }) => {
  return (
    <svg
      viewBox="0 0 54 54"
      data-name="tour-arrow"
      className="absolute h-6 w-6 origin-center"
      style={side ? arrowStyle[side] : {}}
      aria-hidden="true"
    >
      <path id="triangle" d="M27 27L0 0V54L27 27Z" fill="currentColor" />
    </svg>
  );
};

const arrowStyle: Record<Side, React.CSSProperties> = {
  bottom: {
    transform: "translate(-50%, 0) rotate(270deg)",
    left: "50%",
    top: "-23px",
  },
  top: {
    transform: "translate(-50%, 0) rotate(90deg)",
    left: "50%",
    bottom: "-23px",
  },
  right: {
    transform: "translate(0, -50%) rotate(180deg)",
    top: "50%",
    left: "-23px",
  },
  left: {
    transform: "translate(0, -50%) rotate(0deg)",
    top: "50%",
    right: "-23px",
  },
};

export default TourCard;
