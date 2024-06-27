"use client";

import { Loader2Icon } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button, ButtonProps } from "./button";

type Props = ButtonProps & {
  children: React.ReactNode;
};

export function SubmitButton(props: Props) {
  const { children, ...rest } = props;

  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending} {...rest}>
      {pending ? <Loader2Icon className="w-4 h-4 animate-spin mr-2" /> : null}
      {children}
    </Button>
  );
}
