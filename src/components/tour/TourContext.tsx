"use client";
import type { OnboardingTour } from "@prisma/client";
import { useRouter } from "next/navigation";
import type React from "react";
import { createContext, useContext, useState } from "react";
import type { TourContextType, TourProviderProps } from "./types";

const TourContext = createContext<TourContextType | undefined>(undefined);

const useTour = () => {
  const context = useContext(TourContext);
  if (context === undefined) {
    throw new Error("useTour must be used within a TourProvider");
  }
  return context;
};

const TourProvider: React.FC<TourProviderProps> = ({ children, steps }) => {
  const [currentTour, setCurrentTour] = useState<OnboardingTour | null>(null);
  const [currentStep, setCurrentStepState] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const router = useRouter();

  const currentTourSteps = steps.find(
    (tour) => tour.tour === currentTour,
  )?.steps;
  const totalSteps = currentTourSteps?.length ?? 0;
  const currentStepData = currentTourSteps?.[currentStep] ?? null;

  const setCurrentStep = (step: number, delay?: number) => {
    if (delay) {
      setTimeout(() => {
        setCurrentStepState(step);
        setIsVisible(true);
      }, delay);
    } else {
      setCurrentStepState(step);
      setIsVisible(true);
    }
  };

  const closeTour = () => {
    setIsVisible(false);
    setCurrentTour(null);
  };

  const startTour = (tourName: OnboardingTour) => {
    setCurrentTour(tourName);
    setCurrentStepState(0);
    setIsVisible(true);
  };

  const goToStep = async (targetIndex: number, route?: string) => {
    if (!currentTourSteps) return;
    const targetSelector = currentTourSteps[targetIndex].selector;
    try {
      if (route) {
        await router.push(route);
        const observer = new MutationObserver((_mutations, obs) => {
          if (document.querySelector(targetSelector)) {
            setCurrentStepState(targetIndex);
            obs.disconnect();
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
      } else {
        setCurrentStepState(targetIndex);
      }
    } catch (error) {
      console.error("Error navigating between tour steps", error);
    }
  };

  const nextStep = () => {
    if (currentTourSteps && currentStep < currentTourSteps.length - 1) {
      void goToStep(currentStep + 1, currentTourSteps[currentStep].nextRoute);
    }
  };

  const prevStep = () => {
    if (currentTourSteps && currentStep > 0) {
      void goToStep(currentStep - 1, currentTourSteps[currentStep].prevRoute);
    }
  };

  const value: TourContextType = {
    state: {
      currentTour,
      currentStep,
      totalSteps,
      currentStepData,
      currentTourSteps,
      isVisible,
    },
    actions: { setCurrentStep, nextStep, prevStep, closeTour, startTour },
  };

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
};

export { TourProvider, useTour };
