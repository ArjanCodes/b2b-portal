import { LoadingImage } from "@/components/ui/loading-image";
import { MarkdownDescriptionDialog } from "@/features/courses/components/markdown-description-dialog";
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
    <div className="grid items-center grid-cols-1 gap-8 pb-6 xl:grid-cols-2">
      <div className="order-2 min-w-0 w-full space-y-4 xl:order-1">
        <div className="min-w-0 space-y-4">
          <h1 className="wrap-break-word text-[28px] leading-[1.1] font-semibold tracking-[-0.022em]">
            {name}
          </h1>
          <p className="wrap-break-word max-w-prose text-base text-muted-foreground">
            {description}{" "}
            {markdownDescription && (
              <MarkdownDescriptionDialog
                description={markdownDescription}
                trigger={
                  <button
                    type="button"
                    className="cursor-pointer font-medium text-primary"
                  >
                    Read more...
                  </button>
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

      <div className="relative order-1 w-full max-w-xl xl:order-2">
        <LoadingImage
          src={imageUrl ?? ""}
          width={1280}
          height={720}
          sizes="(min-width: 1024px) 576px, (min-width: 768px) 55vw, 80vw"
          loading="eager"
          alt={name}
          className="rounded-xl"
        />
      </div>
    </div>
  );
};
