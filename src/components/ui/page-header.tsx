import { cn } from "@/lib/utils";

// The page's one big title. Use it through `PageHeader`, or alone where the
// title sits next to something else (an image, a status badge).
export const PageTitle = ({
  className,
  ...props
}: React.ComponentProps<"h1">) => (
  <h1
    className={cn("wrap-break-word text-title font-semibold", className)}
    {...props}
  />
);

export const PageHeader = (props: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  id?: string;
}) => (
  <div
    id={props.id}
    className="flex flex-wrap items-start justify-between gap-4"
  >
    <div className="grid min-w-0 flex-1 basis-80 gap-1.5">
      <PageTitle>{props.title}</PageTitle>
      {props.description ? (
        <p className="max-w-prose text-sm leading-[1.45] text-muted-foreground">
          {props.description}
        </p>
      ) : null}
    </div>
    {props.action}
  </div>
);
