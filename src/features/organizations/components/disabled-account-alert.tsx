import { Ban } from "lucide-react";
import { config } from "@/config";

export const DisabledAccountAlert = () => (
  <div
    role="status"
    className="mx-4 mt-4 flex shrink-0 items-start gap-3 rounded-xl border border-border border-l-2 border-l-rose-500 bg-rose-500/5 p-4 shadow-sm lg:mx-6 lg:mt-6 lg:gap-3.5 lg:px-5 lg:py-4"
  >
    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-rose-500/15">
      <Ban className="size-5 text-rose-600 dark:text-rose-400" />
    </span>
    <div>
      <h2 className="mb-1 text-lg font-semibold tracking-tight">
        Your account is disabled
      </h2>
      <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
        Ordering courses and assigning seats are locked. If you think this is a
        mistake or want to reactivate your account, email us at{" "}
        <a
          href={`mailto:${config.email.support}`}
          className="font-medium text-foreground underline underline-offset-4"
        >
          {config.email.support}
        </a>
        .
      </p>
    </div>
  </div>
);
