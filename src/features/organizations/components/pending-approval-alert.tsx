import { Clock } from "lucide-react";

export const PendingApprovalAlert = () => (
  <div
    role="status"
    className="mx-4 mt-4 flex shrink-0 items-start gap-3 rounded-xl border border-border border-l-2 border-l-amber-500 bg-amber-500/5 p-4 shadow-sm lg:mx-6 lg:mt-6 lg:gap-3.5 lg:px-5 lg:py-4"
  >
    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15">
      <Clock className="size-5 text-amber-600 dark:text-amber-400" />
    </span>
    <div>
      <h2 className="mb-1 text-lg font-semibold tracking-tight">
        Your account is set up and under review
      </h2>
      <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
        Our team is reviewing your account now. In the meantime you can{" "}
        <span className="font-medium text-foreground">
          add learners and invite your team
        </span>
        . Ordering courses and assigning seats{" "}
        <span className="font-medium text-foreground">
          stay locked until you&apos;re approved
        </span>
        , and we&apos;ll email you the moment that happens. There&apos;s no need
        to create another account.
      </p>
    </div>
  </div>
);
