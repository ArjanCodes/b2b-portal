"use client";
import type { OnboardingTour } from "@prisma/client";
import { useRouter } from "next/navigation";
import type React from "react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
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

  // Derived: the steps for the active tour, and the active step.
  const currentTourSteps = useMemo(
    () => steps.find((tour) => tour.tour === currentTour)?.steps,
    [steps, currentTour],
  );
  const totalSteps = currentTourSteps?.length ?? 0;
  const currentStepData = currentTourSteps?.[currentStep] ?? null;

  const setCurrentStep = useCallback((step: number, delay?: number) => {
    if (delay) {
      setTimeout(() => {
        setCurrentStepState(step);
        setIsVisible(true);
      }, delay);
    } else {
      setCurrentStepState(step);
      setIsVisible(true);
    }
  }, []);

  const closeTour = useCallback(() => {
    setIsVisible(false);
    setCurrentTour(null);
  }, []);

  const startTour = useCallback((tourName: OnboardingTour) => {
    setCurrentTour(tourName);
    setCurrentStepState(0);
    setIsVisible(true);
  }, []);

  // Move to a sibling step. When the step lives on a different route we push
  // there first and wait for the target element to mount before advancing, so
  // the overlay never points at an element that isn't on screen yet.
  const goToStep = useCallback(
    async (targetIndex: number, route?: string) => {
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
    },
    [currentTourSteps, router],
  );

  const nextStep = useCallback(() => {
    if (currentTourSteps && currentStep < currentTourSteps.length - 1) {
      void goToStep(currentStep + 1, currentTourSteps[currentStep].nextRoute);
    }
  }, [currentTourSteps, currentStep, goToStep]);

  const prevStep = useCallback(() => {
    if (currentTourSteps && currentStep > 0) {
      void goToStep(currentStep - 1, currentTourSteps[currentStep].prevRoute);
    }
  }, [currentTourSteps, currentStep, goToStep]);

  const value = useMemo<TourContextType>(
    () => ({
      state: {
        currentTour,
        currentStep,
        totalSteps,
        currentStepData,
        currentTourSteps,
        isVisible,
      },
      actions: { setCurrentStep, nextStep, prevStep, closeTour, startTour },
    }),
    [
      currentTour,
      currentStep,
      totalSteps,
      currentStepData,
      currentTourSteps,
      isVisible,
      setCurrentStep,
      nextStep,
      prevStep,
      closeTour,
      startTour,
    ],
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
};

export { TourProvider, useTour };
