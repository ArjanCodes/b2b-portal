import { CheckCircle2 } from "lucide-react";

/**
 * Shown at the top of every dashboard page while an organization is still
 * pending manual review. The tone is deliberately reassuring — the account
 * works; ordering courses and assigning seats simply unlock after approval.
 * It promises no timeframe (there is no SLA) and discourages duplicate
 * sign-ups. See issue #98.
 *
 * Theme-native surface (the dark card, not a grey slab) defined by a subtle
 * brand-mint border — dark mode is the primary view.
 */
export const PendingApprovalAlert = () => (
  <div
    role="status"
    className="mx-4 mt-4 flex shrink-0 items-start gap-3 rounded-xl border border-border border-l-2 border-l-primary bg-primary/5 p-4 shadow-sm lg:mx-6 lg:mt-6 lg:gap-3.5 lg:px-5 lg:py-4"
  >
    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15">
      <CheckCircle2 className="size-5 text-primary" />
    </span>
    <div>
      <h2 className="mb-1 text-lg font-semibold tracking-tight">
        Your account is set up and under review
      </h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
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
