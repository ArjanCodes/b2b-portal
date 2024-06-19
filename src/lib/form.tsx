"use client";

import { useFormState } from "react-dom";

type FormProps = {
  children: React.ReactNode;
  action: (prevState: any, formData: FormData) => Promise<ActionResult>;
};

export function Form(props: FormProps) {
  const { action, children } = props;

  const [state, formAction] = useFormState(action, {
    error: null,
  });
  return (
    <form action={formAction}>
      {children}
      <p>{state.error}</p>
    </form>
  );
}

export interface ActionResult {
  error: string | null;
}
