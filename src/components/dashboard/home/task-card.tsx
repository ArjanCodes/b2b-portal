"use client";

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
import { Check, ChevronRight, icons } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOnborda } from "onborda";

type Props = {
  icon: string;
  title: string;
  description: string;
  href: string;
  completed?: boolean;
  disabled?: boolean;
  disabledTooltip?: string;
};

const TaskCard = (props: Props) => {
  const {
    icon,
    title,
    description,
    href,
    completed,
    disabled,
    disabledTooltip,
  } = props;

  const router = useRouter();

  const Icon = icons[icon];

  const { startOnborda } = useOnborda();

  return (
    <Card
      className={cn(
        "flex w-full items-center justify-between hover:cursor-pointer hover:bg-muted/30",
        {
          "hover:cursor-default hover:bg-background": completed,
          "pointer-events-none opacity-50": disabled,
        },
      )}
      onClick={() => {
        if (!completed) {
          router.push(href);
        }
      }}
    >
      <CardHeader className="flex w-full flex-row items-center gap-4">
        <Icon className="h-6 w-6 text-primary" />
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
      </CardHeader>
      <CardFooter className="pl-auto pt-6">
        <Button
          variant="secondary"
          size="icon"
          className="rounded-full disabled:opacity-100 disabled:ring-2 disabled:ring-primary"
          onClick={(e) => {
            e.stopPropagation();

            router.push(href);
            startOnborda("tour1");
          }}
          disabled={completed}
        >
          {completed ? (
            <Check className="h-5 w-5 text-primary" />
          ) : (
            <ChevronRight className="h-6 w-6" />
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
  } = props;

  if (!disabled) {
    return (
      <TaskCard
        icon={icon}
        title={title}
        description={description}
        href={href}
        completed={completed}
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
