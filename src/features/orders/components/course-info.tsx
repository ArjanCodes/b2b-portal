import { LoadingImage } from "@/components/ui/loading-image";
import { MarkdownDescriptionDialog } from "@/features/courses/components/markdown-description-dialog";
import { TermBadge } from "@/features/courses/components/term-badge";
import { termLabel } from "@/features/seats/term-label";
import { UnitPrice } from "./unit-price";

type Props = {
  name: string;
  description: string;
  markdownDescription?: string;
  imageUrl: string | null;
  durationDays: number | null;
};

export const CourseInfo = (props: Props) => {
  const { name, description, markdownDescription, imageUrl, durationDays } =
    props;

  return (
    <div className="grid items-center gap-8 pb-6 xl:grid-cols-2">
      <div className="order-2 w-full space-y-4 xl:order-1">
        <div className="space-y-4">
          <TermBadge durationDays={durationDays} />
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            {name}
          </h1>
          <p className="text-base text-muted-foreground md:text-lg">
            {description}{" "}
            {markdownDescription && (
              <MarkdownDescriptionDialog
                description={markdownDescription}
                trigger={
                  <span className="cursor-pointer font-medium text-primary">
                    Read more...
                  </span>
                }
              />
            )}
          </p>
          <UnitPrice />
          <p className="text-sm text-muted-foreground">
            One seat gives one person {termLabel(durationDays).toLowerCase()}.
            It cannot be transferred.
          </p>
        </div>
      </div>

      <div className="order-1 w-full max-w-xl xl:order-2">
        <LoadingImage
          src={imageUrl ?? ""}
          width={1280}
          height={720}
          alt={name}
          className="rounded-xl"
        />
      </div>
    </div>
  );
};
