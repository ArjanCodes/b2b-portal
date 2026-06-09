"use client";
import { Portal } from "@radix-ui/react-portal";
import { motion, useInView } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";
import { useTour } from "./TourContext";

// Types
import { Side, TourProps } from "./types";

const Tour: React.FC<TourProps> = ({
  children,
  interact = false,
  showTour = true,
  shadowRgb = "0, 0, 0",
  shadowOpacity = "0.2",
  cardTransition = { ease: "anticipate", duration: 0.6 },
  cardComponent: CardComponent,
}) => {
  const {
    state: { currentStep, currentTourSteps, currentStepData, isVisible },
  } = useTour();

  const [elementToScroll, setElementToScroll] = useState<Element | null>(null);
  const [pointerPosition, setPointerPosition] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const currentElementRef = useRef<Element | null>(null);
  const observeRef = useRef(null); // Ref for the observer element
  const isInView = useInView(observeRef);
  const offset = 20;

  // - -
  // Helper function to get element position. Declared before the effects below
  // so they can reference it without a temporal-dead-zone access.
  const getElementPosition = (element: Element) => {
    const { top, left, width, height } = element.getBoundingClientRect();
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollLeft = window.scrollX || document.documentElement.scrollLeft;
    return {
      x: left + scrollLeft,
      y: top + scrollTop,
      width,
      height,
    };
  };

  // - -
  // Initialize
  useEffect(() => {
    if (isVisible && currentTourSteps) {
      // Clean up all elements that might have our styles
      currentTourSteps.forEach((tourStep) => {
        const element = document.querySelector(
          tourStep.selector,
        ) as HTMLElement | null;
        if (element && tourStep !== currentTourSteps[currentStep]) {
          // Reset styles for non-active elements if interaction is enabled
          if (interact) {
            const style = element.style;
            style.position = "";
            style.zIndex = "";
          }
        }
      });

      const step = currentTourSteps[currentStep];
      if (step) {
        const element = document.querySelector(step.selector) as Element | null;
        if (element) {
          // Set styles for current element
          (element as HTMLElement).style.position = "relative";
          if (interact) {
            (element as HTMLElement).style.zIndex = "990";
          }

          // Positioning the tour pointer/overlay requires measuring the live
          // DOM node, so these state updates must run in an effect after layout.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setPointerPosition(getElementPosition(element));
          currentElementRef.current = element;
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setElementToScroll(element);

          const rect = element.getBoundingClientRect();
          const isInViewportWithOffset =
            rect.top >= -offset && rect.bottom <= window.innerHeight + offset;

          if (!isInView || !isInViewportWithOffset) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }
      }
    }

    // Cleanup function for component unmount
    return () => {
      if (currentTourSteps) {
        currentTourSteps.forEach((step) => {
          const element = document.querySelector(
            step.selector,
          ) as HTMLElement | null;
          if (element && interact) {
            element.style.position = "";
            element.style.zIndex = "";
          }
        });
      }
    };
  }, [currentStep, currentTourSteps, isInView, offset, isVisible, interact]);

  // - -
  // Update pointerPosition when currentStep changes
  useEffect(() => {
    if (isVisible && currentTourSteps) {
      const step = currentTourSteps[currentStep];
      if (step) {
        const element = document.querySelector(step.selector) as Element | null;
        if (element) {
          // Positioning the tour pointer/overlay requires measuring the live
          // DOM node, so these state updates must run in an effect after layout.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setPointerPosition(getElementPosition(element));
          currentElementRef.current = element;
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setElementToScroll(element);

          const rect = element.getBoundingClientRect();
          const isInViewportWithOffset =
            rect.top >= -offset && rect.bottom <= window.innerHeight + offset;

          if (!isInView || !isInViewportWithOffset) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }
      }
    }
  }, [currentStep, currentTourSteps, isInView, offset, isVisible]);

  useEffect(() => {
    if (elementToScroll && !isInView && isVisible) {
      const rect = elementToScroll.getBoundingClientRect();
      const isAbove = rect.top < 0;
      elementToScroll.scrollIntoView({
        behavior: "smooth",
        block: isAbove ? "center" : "center",
        inline: "center",
      });
    }
  }, [elementToScroll, isInView, isVisible]);

  // - -
  // Update pointer position on window resize
  const updatePointerPosition = () => {
    if (currentTourSteps) {
      const step = currentTourSteps[currentStep];
      if (step) {
        const element = document.querySelector(step.selector) as Element | null;
        if (element) {
          setPointerPosition(getElementPosition(element));
        }
      }
    }
  };

  // - -
  // Update pointer position on window resize
  useEffect(() => {
    if (isVisible) {
      window.addEventListener("resize", updatePointerPosition);
      return () => window.removeEventListener("resize", updatePointerPosition);
    }
  }, [currentStep, currentTourSteps, isVisible]);

  // - -
  // Card Side
  const getCardStyle = (side?: Side) => {
    switch (side) {
      case "top":
        return {
          transform: `translate(-50%, 0)`,
          left: "50%",
          bottom: "100%",
          marginBottom: "25px",
        };
      case "bottom":
        return {
          transform: `translate(-50%, 0)`,
          left: "50%",
          top: "100%",
          marginTop: "25px",
        };
      case "left":
        return {
          transform: `translate(0, -50%)`,
          right: "100%",
          top: "50%",
          marginRight: "25px",
        };
      case "right":
        return {
          transform: `translate(0, -50%)`,
          left: "100%",
          top: "50%",
          marginLeft: "25px",
        };
      case "top-left":
        return {
          bottom: "100%",
          marginBottom: "25px",
        };
      case "top-right":
        return {
          right: 0,
          bottom: "100%",
          marginBottom: "25px",
        };
      case "bottom-left":
        return {
          top: "100%",
          marginTop: "25px",
        };
      case "bottom-right":
        return {
          right: 0,
          top: "100%",
          marginTop: "25px",
        };
      case "right-bottom":
        return {
          left: "100%",
          bottom: 0,
          marginLeft: "25px",
        };
      case "right-top":
        return {
          left: "100%",
          top: 0,
          marginLeft: "25px",
        };
      case "left-bottom":
        return {
          right: "100%",
          bottom: 0,
          marginRight: "25px",
        };
      case "left-top":
        return {
          right: "100%",
          top: 0,
          marginRight: "25px",
        };
      default:
        return {}; // Default case if no side is specified
    }
  };

  // - -
  // Overlay Variants
  const variants = {
    visible: { opacity: 1 },
    hidden: { opacity: 0 },
  };

  // - -
  // Pointer Options
  const pointerPadding = currentStepData?.pointerPadding ?? 30;
  const pointerPadOffset = pointerPadding / 2;
  const pointerRadius = currentStepData?.pointerRadius ?? 28;

  return (
    <div data-name="tour-wrapper" className="relative w-full" data-tour="dev">
      {/* Container for the Website content */}
      <div data-name="tour-site" className="block w-full">
        {children}
      </div>

      {/* Tour Overlay Step Content */}
      {showTour && pointerPosition && isVisible && CardComponent && (
        <Portal>
          {!interact && <div className="fixed inset-0 z-900" />}
          <motion.div
            data-name="tour-overlay"
            className="absolute inset-0"
            initial="hidden"
            animate={isVisible ? "visible" : "hidden"}
            variants={variants}
            transition={{ duration: 0.5 }}
          >
            <motion.div
              data-name="tour-pointer"
              className="relative z-900"
              style={{
                boxShadow: `0 0 200vw 200vh rgba(${shadowRgb}, ${shadowOpacity})`,
                borderRadius: `${pointerRadius}px ${pointerRadius}px ${pointerRadius}px ${pointerRadius}px`,
              }}
              initial={
                pointerPosition
                  ? {
                      x: pointerPosition.x - pointerPadOffset,
                      y: pointerPosition.y - pointerPadOffset,
                      width: pointerPosition.width + pointerPadding,
                      height: pointerPosition.height + pointerPadding,
                    }
                  : {}
              }
              animate={
                pointerPosition
                  ? {
                      x: pointerPosition.x - pointerPadOffset,
                      y: pointerPosition.y - pointerPadOffset,
                      width: pointerPosition.width + pointerPadding,
                      height: pointerPosition.height + pointerPadding,
                    }
                  : {}
              }
              transition={cardTransition}
            >
              {/* Card */}
              <div
                className="pointer-events-auto absolute z-950 flex max-w-full min-w-min flex-col transition-all"
                data-name="tour-card"
                style={getCardStyle(currentStepData?.side)}
              >
                <CardComponent />
              </div>
            </motion.div>
          </motion.div>
        </Portal>
      )}
    </div>
  );
};

export default Tour;
