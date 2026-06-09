"use client";
import { XIcon } from "lucide-react";
import { useCountdownTimer } from "@/hooks/countdown-timer";
import { useLocalStorage } from "@/hooks/local-storage";

type Props = {
  message: React.ReactNode | string;
  startDateTime?: Date;
  endDateTime: Date;
};

export const CountdownBanner = (props: Props) => {
  const { message, startDateTime, endDateTime } = props;
  const { days, hours, minutes, seconds, isFinished } =
    useCountdownTimer(endDateTime);

  const [isVisible, setIsVisible, isMounted] = useLocalStorage(
    "showCountdownBanner",
    !((startDateTime && new Date() < startDateTime) || isFinished),
  );

  if (!isMounted || !isVisible) {
    return null;
  }

  const handleClose = () => {
    setIsVisible(false);
  };

  return (
    <div className="relative left-0 z-10 w-full bg-secondary px-4 dark:bg-primary lg:pl-6">
      <div className="mx-auto flex flex-col items-center gap-4 px-4 py-4 lg:flex-row lg:justify-between lg:pl-6">
        <h4 className="text-center font-semibold leading-snug tracking-tight text-secondary-foreground dark:text-primary-foreground md:text-[1.25rem] lg:text-left">
          {message}
        </h4>
        <div className="flex w-full items-center justify-center gap-8 md:justify-end md:gap-48">
          <div className="flex gap-2 text-center">
            <div className="flex h-16 w-16 flex-col items-center justify-center rounded-md bg-[#00D396]/80 dark:bg-primary-foreground">
              <div className="text-lg font-bold md:text-2xl">{days}</div>
              <div className="text-xs md:text-sm">Days</div>
            </div>
            <div className="flex h-16 w-16 flex-col items-center justify-center rounded-md bg-[#00D396]/80 dark:bg-primary-foreground">
              <div className="text-lg font-bold md:text-2xl">{hours}</div>
              <div className="text-xs md:text-sm">Hours</div>
            </div>
            <div className="flex h-16 w-16 flex-col items-center justify-center rounded-md bg-[#00D396]/80 dark:bg-primary-foreground">
              <div className="text-lg font-bold md:text-2xl">{minutes}</div>
              <div className="text-xs md:text-sm">Minutes</div>
            </div>
            <div className="flex h-16 w-16 flex-col items-center justify-center rounded-md bg-[#00D396]/80 dark:bg-primary-foreground">
              <div className="text-lg font-bold md:text-2xl">{seconds}</div>
              <div className="text-xs md:text-sm">Seconds</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 text-secondary-foreground hover:text-secondary-foreground/80 dark:text-primary-foreground dark:hover:text-primary-foreground/80"
            aria-label="Close countdown banner"
          >
            <XIcon className="size-8" />
          </button>
        </div>
      </div>
    </div>
  );
};
