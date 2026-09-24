import { Ban } from "lucide-react";
import { config } from "@/config";

/**
 * Shown at the top of every dashboard page while an organization has been
 * disabled by a sys admin. Ordering courses and assigning seats stay locked,
 * same as the pending state, but there is no promise of an email: the org
 * admin has to reach out.
 *
 * Theme-native surface (the dark card, not a grey slab) defined by a subtle
 * brand-mint border, matching `PendingApprovalAlert`.
 */
export const DisabledAccountAlert = () => (
  <div
    role="status"
    className="mx-4 mt-4 flex shrink-0 items-start gap-3 rounded-xl border border-border border-l-2 border-l-primary bg-primary/5 p-4 shadow-sm lg:mx-6 lg:mt-6 lg:gap-3.5 lg:px-5 lg:py-4"
  >
    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15">
      <Ban className="size-5 text-primary" />
    </span>
    <div>
      <h2 className="mb-1 text-lg font-semibold tracking-tight">
        Your account is disabled
      </h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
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
