import type { VariantProps } from "class-variance-authority";
import { CheckIcon } from "lucide-react";
import type React from "react";
import { Toggle, type toggleVariants } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<typeof Toggle> &
  VariantProps<typeof toggleVariants>;

function ToggleWithCheck({ ref, ...props }: Props) {
  const { className, ...options } = props;

  return (
    <Toggle ref={ref} {...options} className={cn("group", className)}>
      <CheckIcon className="mr-2 size-0 opacity-0 transition-all duration-300 group-data-[state=on]:size-4 group-data-[state=on]:opacity-100" />
      {props.children}
    </Toggle>
  );
}

export { ToggleWithCheck };
