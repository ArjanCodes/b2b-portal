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
      <h1 className="wrap-break-word text-[28px] leading-[1.1] font-semibold tracking-[-0.022em]">
        {props.title}
      </h1>
      {props.description ? (
        <p className="max-w-prose text-sm leading-[1.45] text-muted-foreground">
          {props.description}
        </p>
      ) : null}
    </div>
    {props.action}
  </div>
);
