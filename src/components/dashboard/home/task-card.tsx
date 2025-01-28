"use client";

import { restartOnboardingAction } from "@/actions/onboarding";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { OnboardingTour } from "@prisma/client";
import { Check, ChevronRight, icons } from "lucide-react";
import { useAction } from "next-safe-action/hooks";
import { useRouter } from "next/navigation";

type Props = {
  icon: string;
  title: string;
  description: string;
  href: string;
  completed?: boolean;
  disabled?: boolean;
  disabledTooltip?: string;
  tourName: OnboardingTour;
};

const TaskCard = (props: Props) => {
  const { icon, title, description, href, completed, disabled, tourName } =
    props;

  const router = useRouter();

  const Icon = icons[icon];

  const { executeAsync } = useAction(restartOnboardingAction);

  return (
    <Card
      className={cn(
        "flex w-full items-center justify-between hover:cursor-pointer hover:bg-muted/30",
        {
          "pointer-events-none opacity-50": disabled,
        },
      )}
      onClick={async () => {
        if (disabled) {
          return;
        }

        if (completed) {
          await executeAsync({ tourName: tourName });
        }

        router.push(href);
      }}
    >
      <CardHeader className="flex w-full flex-row items-center gap-4">
        <Icon className="h-6 w-6 flex-shrink-0 text-primary" />
        <div className="space-y-1">
          <CardTitle className="max-sm:text-lg">{title}</CardTitle>
          <CardDescription className="max-sm:text-sm">
            {description}
          </CardDescription>
        </div>
      </CardHeader>
      <CardFooter className="pt-6">
        <Button
          variant="secondary"
          size="icon"
          className="rounded-full disabled:opacity-100 disabled:ring-2 disabled:ring-primary max-sm:size-7"
          onClick={(e) => {
            e.stopPropagation();

            router.push(href);
          }}
        >
          {completed ? (
            <Check className="size-5 text-primary max-sm:size-4" />
          ) : (
            <ChevronRight className="size-6 max-sm:size-5" />
          )}
        </Button>
      </CardFooter>
    </Card>
  );
};

export const TaskCardWithTooltip = (props: Props) => {
  const {
    icon,
    title,
    description,
    href,
    completed,
    disabled,
    disabledTooltip,
    tourName,
  } = props;

  if (!disabled) {
    return (
      <TaskCard
        icon={icon}
        title={title}
        description={description}
        href={href}
        completed={completed}
        tourName={tourName}
      />
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div tabIndex={0}>
            <TaskCard
              icon={icon}
              title={title}
              description={description}
              href={href}
              completed={completed}
              disabled={disabled}
              tourName={tourName}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p>{disabledTooltip || ""}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
