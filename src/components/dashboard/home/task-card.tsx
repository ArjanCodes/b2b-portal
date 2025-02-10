"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Check, ChevronRight } from "lucide-react";
import { type IconName } from "lucide-react/dynamic";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";

const DynamicIcon = dynamic(() =>
  import("lucide-react/dynamic").then((mod) => mod.DynamicIcon),
);

type Props = {
  icon: IconName;
  title: string;
  description: string;
  href: string;
  completed?: boolean;
  disabled?: boolean;
  disabledMessage?: string;
};

export const TaskCard = (props: Props) => {
  const {
    icon,
    title,
    description,
    href,
    completed,
    disabled,
    disabledMessage,
  } = props;

  const router = useRouter();

  return (
    <Card
      className={cn(
        "flex w-full items-center justify-between hover:cursor-pointer hover:bg-muted/30",
        {
          "pointer-events-none opacity-50": disabled,
        },
      )}
      onClick={() => !disabled && router.push(href)}
    >
      <CardHeader className="flex w-full flex-row items-center gap-4">
        <DynamicIcon
          name={icon}
          className="h-6 w-6 flex-shrink-0 text-primary"
        />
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
          asChild
        >
          <Link href={href}>
            {completed ? (
              <Check className="size-5 text-primary max-sm:size-4" />
            ) : (
              <ChevronRight className="size-6 max-sm:size-5" />
            )}
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
};
