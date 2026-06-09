import type { ToggleProps } from "@radix-ui/react-toggle";
import type { VariantProps } from "class-variance-authority";
import { CheckIcon } from "lucide-react";
import React from "react";
import { Toggle, type toggleVariants } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

type Props = ToggleProps & VariantProps<typeof toggleVariants>;

const ToggleWithCheck = React.forwardRef<
  React.ElementRef<typeof Toggle>,
  Props
>((props, ref) => {
  const { className, ...options } = props;

  return (
    <Toggle ref={ref} {...options} className={cn("group", className)}>
      <CheckIcon className="mr-2 size-0 opacity-0 transition-all duration-300 group-data-[state=on]:size-4 group-data-[state=on]:opacity-100" />
      {props.children}
    </Toggle>
  );
});

ToggleWithCheck.displayName = "ToggleWithCheck";

export { ToggleWithCheck };
