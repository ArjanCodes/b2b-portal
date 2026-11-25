import { config } from "@/config";
import { type CreateEventResult, createEvent } from "@/features/events/db";
import {
  type EventPayload,
  type EventType,
  eventPayloadSchema,
  type RecordEventInput,
  recordEventInputSchema,
} from "@/features/events/schema";
import { bestEffort } from "@/lib/helpers/best-effort";
import { formatAge } from "@/lib/helpers/date";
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
  organization_approved: ["feed"],
  quote_accepted: ["feed"],
  invoice_finalized: ["feed"],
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
    case "organization_approved":
      return {
        title: "Organization approved",
        text: `Organization ${payload.organizationName} was approved and can now sign in.`,
        facts: [{ label: "Organization", value: payload.organizationName }],
        href: `/admin/organizations/${organizationId}`,
      };
    case "quote_accepted": {
      const quote = payload.quoteNumber ?? payload.quoteId;
      const totalAmount = formatCurrencyFromCents(
        payload.amountTotal,
        payload.currency,
      );

      return {
        title: "Quote accepted",
        text: `Quote ${quote} for ${payload.organizationName} was accepted (total: ${totalAmount}).`,
        facts: [
          { label: "Organization", value: payload.organizationName },
          { label: "Quote", value: quote },
          { label: "Total", value: totalAmount },
        ],
        href: stripeDashboardUrl("quotes", payload.quoteId),
      };
    }
    case "invoice_finalized": {
      const invoice = payload.invoiceNumber ?? payload.invoiceId;
      const totalAmount = formatCurrencyFromCents(
        payload.invoiceTotal,
        payload.currency,
      );

      return {
        title: "Invoice finalized",
        text: `Invoice ${invoice} for ${payload.organizationName} was finalized (total: ${totalAmount}).`,
        facts: [
          { label: "Organization", value: payload.organizationName },
          { label: "Invoice", value: invoice },
          { label: "Total", value: totalAmount },
        ],
        href: `/admin/organizations/${organizationId}`,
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

export const RECENT_ACTIVITY_LIMIT = 20;

export type StoredEvent = {
  id: string;
  organizationId: string;
  actorUserId: string | null;
  payload: unknown;
  createdAt: Date;
};

export type ActivityRow = {
  id: string;
  title: string;
  text: string;
  organization: { name: string; href: string };
  actorName: string | null;
  age: string;
};

export function buildActivityFeed(input: {
  events: StoredEvent[];
  actorNames: Map<string, string>;
  now: Date;
}): { rows: ActivityRow[]; invalidEventIds: string[] } {
  const rows: ActivityRow[] = [];
  const invalidEventIds: string[] = [];

  for (const event of input.events.toSorted(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
  )) {
    const parsed = eventPayloadSchema.safeParse(event.payload);

    if (!parsed.success) {
      invalidEventIds.push(event.id);
      continue;
    }

    const described = describe({
      organizationId: event.organizationId,
      payload: parsed.data,
    });

    rows.push({
      id: event.id,
      title: described.title,
      text: described.text,
      organization: {
        name: parsed.data.organizationName,
        href: `/admin/organizations/${event.organizationId}`,
      },
      actorName: event.actorUserId
        ? (input.actorNames.get(event.actorUserId) ?? "Deleted user")
        : null,
      age: formatAge(input.now.getTime() - event.createdAt.getTime()),
    });
  }

  return { rows, invalidEventIds };
}
