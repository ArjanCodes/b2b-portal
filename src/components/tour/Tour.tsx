"use client";
import { Portal } from "@radix-ui/react-portal";
import { motion, type Transition } from "framer-motion";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { config } from "@/config";
import TourCard from "./card";
import { useTour } from "./TourContext";
import type { Side } from "./types";

// Fixed presentation values — previously props, but there is a single call site.
const SHADOW = "rgba(53, 53, 53, 0.8)";
const CARD_TRANSITION: Transition = {
  type: "spring",
  stiffness: 100,
  damping: 18,
};

// Where the card sits relative to the highlighted element, keyed by side.
const cardStyle: Record<Side, React.CSSProperties> = {
  top: {
    transform: "translate(-50%, 0)",
    left: "50%",
    bottom: "100%",
    marginBottom: "25px",
  },
  bottom: {
    transform: "translate(-50%, 0)",
    left: "50%",
    top: "100%",
    marginTop: "25px",
  },
  left: {
    transform: "translate(0, -50%)",
    right: "100%",
    top: "50%",
    marginRight: "25px",
  },
  right: {
    transform: "translate(0, -50%)",
    left: "100%",
    top: "50%",
    marginLeft: "25px",
  },
};

const Tour = ({ children }: { children: React.ReactNode }) => {
  const {
    state: { currentStep, currentTourSteps, currentStepData, isVisible },
  } = useTour();

  const [pointerPosition, setPointerPosition] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  // Measure an element in document space so the overlay (portaled to <body>,
  // positioned absolutely) lines up regardless of scroll offset.
  const getElementPosition = useCallback((element: Element) => {
    const { top, left, width, height } = element.getBoundingClientRect();
    return {
      x: left + (window.scrollX || document.documentElement.scrollLeft),
      y: top + (window.scrollY || document.documentElement.scrollTop),
      width,
      height,
    };
  }, []);

  // Highlight the active step's element, measure it for the overlay, and scroll
  // it into view. The lift/cleanup resets every step element's styles so no
  // previous step is left elevated.
  useEffect(() => {
    if (!isVisible || !currentTourSteps) return;

    const step = currentTourSteps[currentStep];
    const element = step
      ? (document.querySelector(step.selector) as HTMLElement | null)
      : null;

    if (element) {
      element.style.position = "relative";
      element.style.zIndex = "990";
      setPointerPosition(getElementPosition(element));
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    return () => {
      for (const tourStep of currentTourSteps) {
        const el = document.querySelector(
          tourStep.selector,
        ) as HTMLElement | null;
        if (el) {
          el.style.position = "";
          el.style.zIndex = "";
        }
      }
    };
  }, [currentStep, currentTourSteps, isVisible, getElementPosition]);

  // Keep the overlay aligned with its element across window resizes.
  useEffect(() => {
    if (!isVisible || !currentTourSteps) return;

    const onResize = () => {
      const element = currentTourSteps[currentStep]
        ? document.querySelector(currentTourSteps[currentStep].selector)
        : null;
      if (element) setPointerPosition(getElementPosition(element));
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [currentStep, currentTourSteps, isVisible, getElementPosition]);

  const pointerPadding = currentStepData?.pointerPadding ?? 30;
  const pointerPadOffset = pointerPadding / 2;
  const pointerRadius = currentStepData?.pointerRadius ?? 28;

  const pointerFrame = pointerPosition
    ? {
        x: pointerPosition.x - pointerPadOffset,
        y: pointerPosition.y - pointerPadOffset,
        width: pointerPosition.width + pointerPadding,
        height: pointerPosition.height + pointerPadding,
      }
    : {};

  return (
    <div data-name="tour-wrapper" className="relative w-full">
      <div data-name="tour-site" className="block w-full">
        {children}
      </div>

      {config.featureFlags.onboardingEnabled &&
        pointerPosition &&
        isVisible && (
          <Portal>
            <motion.div
              data-name="tour-overlay"
              className="absolute inset-0"
              initial="hidden"
              animate="visible"
              variants={{ visible: { opacity: 1 }, hidden: { opacity: 0 } }}
              transition={{ duration: 0.5 }}
            >
              <motion.div
                data-name="tour-pointer"
                className="relative z-900"
                style={{
                  boxShadow: `0 0 200vw 200vh ${SHADOW}`,
                  borderRadius: `${pointerRadius}px`,
                }}
                initial={pointerFrame}
                animate={pointerFrame}
                transition={CARD_TRANSITION}
              >
                <div
                  className="pointer-events-auto absolute z-950 flex max-w-full min-w-min flex-col transition-all"
                  data-name="tour-card"
                  style={
                    currentStepData?.side ? cardStyle[currentStepData.side] : {}
                  }
                >
                  <TourCard />
                </div>
              </motion.div>
            </motion.div>
          </Portal>
        )}
    </div>
  );
};

export default Tour;
