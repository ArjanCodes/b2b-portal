import { cn } from "@/lib/utils";

const descriptionClass =
  "max-w-[680px] text-sm leading-relaxed text-muted-foreground";

export const PageHeader = (props: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
}) => (
  <div
    id={props.id}
    className="flex flex-wrap items-start justify-between gap-4"
  >
    <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1.5">
      <h1 className="text-2xl leading-tight font-semibold tracking-[-0.02em]">
        {props.title}
      </h1>
      {props.description ? (
        <p className={descriptionClass}>{props.description}</p>
      ) : null}
    </div>
    {props.action}
  </div>
);

export const SectionHeader = (props: {
  title: React.ReactNode;
  description?: React.ReactNode;
  id?: string;
}) => (
  <div id={props.id} className="flex flex-col gap-1">
    <h2 className="text-base leading-snug font-semibold tracking-[-0.01em]">
      {props.title}
    </h2>
    {props.description ? (
      <p className={descriptionClass}>{props.description}</p>
    ) : null}
  </div>
);

export const Section = (props: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
  className?: string;
}) => (
  <section
    id={props.id}
    className={cn("flex flex-col gap-4 border-t pt-7", props.className)}
  >
    <SectionHeader title={props.title} description={props.description} />
    {props.children}
  </section>
);

export const SettingsSections = (props: { children: React.ReactNode }) => (
  <div className="flex flex-col gap-8">{props.children}</div>
);

export const SettingsSection = (props: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  headerId?: string;
  id?: string;
}) => (
  <section
    id={props.id}
    className="grid gap-5 border-t pt-8 first:border-t-0 first:pt-0 lg:grid-cols-[280px_minmax(0,560px)] lg:gap-14"
  >
    <SectionHeader
      id={props.headerId}
      title={props.title}
      description={props.description}
    />
    <div className="flex min-w-0 flex-col gap-4">{props.children}</div>
  </section>
);
