import { cn } from "@/lib/utils";

export const AdminPage = (props: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "grid grid-cols-[minmax(0,1fr)] gap-6 p-5 lg:px-10 lg:pt-8 lg:pb-10",
      props.className,
    )}
  >
    {props.children}
  </div>
);

export const PageHeader = (props: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="grid min-w-0 flex-1 basis-80 gap-1.5">
      <h1 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.022em]">
        {props.title}
      </h1>
      {props.description ? (
        <p className="text-sm leading-[1.45] text-muted-foreground">
          {props.description}
        </p>
      ) : null}
    </div>
    {props.action}
  </div>
);
