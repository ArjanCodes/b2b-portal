import { config } from "@/config";
import { type CreateEventResult, createEvent } from "@/features/events/db";
import {
  type EventPayload,
  type EventType,
  type RecordEventInput,
  recordEventInputSchema,
} from "@/features/events/schema";
import { bestEffort } from "@/lib/helpers/best-effort";
import { logger } from "@/lib/helpers/logger";
import { formatCurrencyFromCents } from "@/lib/helpers/string";
import { stripeDashboardUrl } from "@/lib/integrations/stripe-dashboard";
import { sendTeamsCard } from "@/lib/integrations/teams";

export type EventSink = "teams" | "feed";

export const EVENT_ROUTES: Record<EventType, readonly EventSink[]> = {
  account_created: ["teams", "feed"],
  account_activated: ["teams", "feed"],
  order_placed: ["teams", "feed"],
  quote_requested: ["teams", "feed"],
};

export type EventFact = {
  label: string;
  value: string;
};

export type DescribedEvent = {
  title: string;
  text: string;
  facts: EventFact[];
  href: string;
  actionLabel?: string;
};

export function describe(event: {
  organizationId: string;
  payload: EventPayload;
}): DescribedEvent {
  const { organizationId, payload } = event;

  switch (payload.type) {
    case "account_created":
      return {
        title: "New account created",
        text: `Organization ${payload.organizationName} has created an account and is pending approval.`,
        facts: [{ label: "Organization", value: payload.organizationName }],
        href: `/admin/organizations/${organizationId}`,
      };
    case "account_activated":
      return {
        title: "Account activated",
        text: `User ${payload.userEmail} has activated their account.`,
        facts: [
          { label: "Organization", value: payload.organizationName },
          { label: "User", value: payload.userEmail },
        ],
        href: `/admin/organizations/${organizationId}`,
      };
    case "order_placed": {
      const shouldAutoFinalize =
        config.featureFlags.automaticallyFinalizeInvoice &&
        payload.invoiceFinalizationPolicy === "AUTOMATIC";
      const isManual = !shouldAutoFinalize;
      const totalAmount = formatCurrencyFromCents(
        payload.invoiceTotal,
        payload.currency,
      );
      const seatWord = payload.quantity === 1 ? "seat" : "seats";

      return {
        title: isManual
          ? `New order placed for ${payload.organizationName} (Approval Needed)`
          : `New order placed for ${payload.organizationName}`,
        text: `Organization ${payload.organizationName} has placed an order for ${payload.quantity} ${seatWord} of ${payload.productName} (total: ${totalAmount}).`,
        facts: [
          { label: "Organization", value: payload.organizationName },
          { label: "Product", value: payload.productName },
          { label: "Seats", value: String(payload.quantity) },
          { label: "Total", value: totalAmount },
        ],
        href: stripeDashboardUrl("invoices", payload.invoiceId),
        actionLabel: isManual ? "Finalize invoice" : "View invoice",
      };
    }
    case "quote_requested": {
      const seatWord = payload.quantity === 1 ? "seat" : "seats";

      return {
        title: `Quote requested by ${payload.organizationName}`,
        text: `Organization ${payload.organizationName} has requested a quote for ${payload.quantity} ${seatWord} of ${payload.courseName}.`,
        facts: [
          { label: "Organization", value: payload.organizationName },
          { label: "Course", value: payload.courseName },
          { label: "Seats", value: String(payload.quantity) },
        ],
        href: stripeDashboardUrl("quotes", payload.quoteId),
        actionLabel: "Review draft quote",
      };
    }
  }
}

export type EventSinkHandler = (described: DescribedEvent) => Promise<void>;

const deliverToTeams: EventSinkHandler = async (described) => {
  await sendTeamsCard({
    title: described.title,
    text: described.text,
    facts: described.facts,
    action: described.actionLabel
      ? { label: described.actionLabel, url: described.href }
      : undefined,
  });
};

const defaultSinks: Partial<Record<EventSink, EventSinkHandler>> = {
  teams: deliverToTeams,
};

export type RecordEventResult =
  | { status: "recorded"; eventId: string }
  | { status: "duplicate" }
  | { status: "invalid" }
  | { status: "failed" };

export async function recordEvent(
  input: RecordEventInput,
  options?: {
    sinks?: Partial<Record<EventSink, EventSinkHandler>>;
  },
): Promise<RecordEventResult> {
  const parsed = recordEventInputSchema.safeParse(input);
  if (!parsed.success) {
    logger.error(
      `Invalid event payload: ${parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join(", ")}`,
    );
    return { status: "invalid" };
  }

  const { organizationId, actorUserId, dedupeKey, payload } = parsed.data;

  let created: CreateEventResult;
  try {
    created = await createEvent({
      type: payload.type,
      organizationId,
      actorUserId,
      dedupeKey,
      payload,
    });
  } catch (error) {
    logger.error(
      `Failed to record event ${payload.type} for organization ${organizationId}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { status: "failed" };
  }

  if (created.status === "duplicate") {
    return { status: "duplicate" };
  }

  const described = describe({ organizationId, payload });
  const sinks = options?.sinks
    ? { ...defaultSinks, ...options.sinks }
    : defaultSinks;

  for (const sinkName of EVENT_ROUTES[payload.type]) {
    const handler = sinks[sinkName];
    if (!handler) continue;
    await bestEffort(`event sink ${sinkName} for ${payload.type}`, () =>
      handler(described),
    );
  }

  return { status: "recorded", eventId: created.event.id };
}
