"use client";

import { cn } from "@/lib/utils";
import { useFormState } from "react-dom";

type FormProps = {
  children: React.ReactNode;
  action: (prevState: any, formData: FormData) => Promise<ActionResult>;
  className?: string;
  id?: string;
};

export function Form(props: FormProps) {
  const { id, action, children, className } = props;

  const [state, formAction] = useFormState(action, {
    error: null,
  });
  return (
    <form action={formAction} id={id} className={cn("grid gap-4", className)}>
      {children}
      <p className=" text-red-500 text-sm">{state.error}</p>
    </form>
  );
}

export interface ActionResult {
  error: string | null;
}
