"use client";

import { completeOnboardingAction } from "@/features/onboarding/actions";
import { type CardComponentProps, useOnborda } from "@/components/onborda";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { XIcon } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import React from "react";

const OnboardingCard: React.FC<CardComponentProps> = ({
  step,
  currentStep,
  totalSteps,
  nextStep,
  prevStep,
  arrow,
}) => {
  const { closeOnborda, currentTour } = useOnborda();

  const { executeAsync } = useAction(completeOnboardingAction);

  const handleFinish = async () => {
    closeOnborda();
    await executeAsync({ tourName: currentTour! });
  };

  return (
    <Card className="max-w-vw w-96 rounded-3xl border-0">
      <CardHeader>
        <div className="flex w-full items-start justify-between">
          <div>
            <CardTitle className="mb-2 text-lg">
              {step.icon} {step.title}
            </CardTitle>
            <CardDescription>
              {currentStep + 1} of {totalSteps}
            </CardDescription>
          </div>
          <Button variant="ghost" size="icon" onClick={handleFinish}>
            <XIcon size={16} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>{step.content}</CardContent>
      <CardFooter>
        <div className="flex w-full justify-between">
          {currentStep !== 0 && (
            <Button onClick={() => prevStep()}>Previous</Button>
          )}
          {currentStep + 1 !== totalSteps && (
            <Button onClick={() => nextStep()} className="ml-auto">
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
      <span className="text-card">{arrow}</span>
    </Card>
  );
};

export default OnboardingCard;
