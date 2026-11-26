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
