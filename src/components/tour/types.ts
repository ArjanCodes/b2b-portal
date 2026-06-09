import type { OnboardingTour } from "@prisma/client";
import type { Transition } from "framer-motion";

// The side a tour card/arrow sits on relative to the highlighted element.
export type Side =
  | "top"
  | "bottom"
  | "left"
  | "right"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "left-top"
  | "left-bottom"
  | "right-top"
  | "right-bottom";

// Step
export interface Step {
  // Step Content
  icon: React.ReactNode | string | null;
  title: string;
  content: React.ReactNode;
  selector: string;
  // Options
  side?: Side;
  pointerPadding?: number;
  pointerRadius?: number;
  // Routing
  nextRoute?: string;
  prevRoute?: string;
}

// A named tour and the steps it walks through.
export interface TourDefinition {
  tour: OnboardingTour;
  steps: Step[];
}

// Context interface — the contract every consumer (including the card) reads
// from. State is derived and owned by the provider; actions drive navigation.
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

// Provider owns the tour definitions and all navigation state.
export interface TourProviderProps {
  children: React.ReactNode;
  steps: TourDefinition[];
}

// The presentational overlay. The card is injected but receives no props — it
// reads everything it needs from the tour context.
export interface TourProps {
  children: React.ReactNode;
  interact?: boolean;
  showTour?: boolean;
  shadowRgb?: string;
  shadowOpacity?: string;
  cardTransition?: Transition;
  cardComponent?: React.ComponentType;
}
