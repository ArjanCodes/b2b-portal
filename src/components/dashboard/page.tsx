import { cn } from "@/lib/utils";

export const FORM_WIDTH = "max-w-160";

export const Section = (props: {
  title: string;
  description?: string;
  id?: string;
  className?: string;
  children: React.ReactNode;
}) => (
  <section id={props.id} className={cn("grid gap-4", props.className)}>
    <div className="grid gap-1.5">
      <h2 className="text-xl leading-none font-semibold tracking-tight">
        {props.title}
      </h2>
      {props.description ? (
        <p className="max-w-prose text-sm text-muted-foreground">
          {props.description}
        </p>
      ) : null}
    </div>
    {props.children}
  </section>
);
