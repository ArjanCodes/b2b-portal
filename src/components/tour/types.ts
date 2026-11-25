import type { OnboardingTour } from "@prisma/client";

export type Side = "top" | "bottom" | "left" | "right";

export interface Step {
  icon: React.ReactNode | string | null;
  title: string;
  content: React.ReactNode;
  selector: string;
  side?: Side;
  pointerPadding?: number;
  pointerRadius?: number;
  nextRoute?: string;
  prevRoute?: string;
}

export interface TourDefinition {
  tour: OnboardingTour;
  steps: Step[];
}

export interface TourState {
  currentTour: OnboardingTour | null;
  currentStep: number;
  totalSteps: number;
  currentStepData: Step | null;
  currentTourSteps: Step[] | undefined;
  isVisible: boolean;
}

export interface TourActions {
  setCurrentStep: (step: number, delay?: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  closeTour: () => void;
  startTour: (tourName: OnboardingTour) => void;
}

export interface TourContextType {
  state: TourState;
  actions: TourActions;
}

export interface TourProviderProps {
  children: React.ReactNode;
  steps: TourDefinition[];
}
